/**
 * rederive (CLI: rdv) — the trust-nothing package manager.
 *
 * A SIR package ships its CONTRACT (the SIR spec + a held-out oracle), not trusted bytes.
 * A consumer either VERIFIES the shipped implementation against that contract (`check`, deterministic,
 * free) or REBUILDS it locally from the spec (`resynth`, torches tokens, quorum-verified) — never
 * trusting the publisher's binary. The oracle is the independent source of truth nobody upstream can move.
 *
 *   rdv init    [dir]                install the rederive frame into a project: CLAUDE.md/AGENTS.md section,
 *                                      contract-guard + verify hooks, agent roster, pre-commit + CI seal
 *   rdv init --lang L --type T      also scaffold that profile (plugins/rederive/profiles/L-T), wire the
 *                                      plugin marketplace + enabledPlugins into
 *                                      .claude/settings.json, write rederive.lock, then run `rdv doctor`
 *   rdv doctor  [--brief] [--strict] compare the live judge (sir-factory/rdv/toolchain) to rederive.lock
 *   rdv claude  [args…]              report sir-factory (optional), init if needed, exec `claude`
 *   rdv setup                        ONCE per machine: a global setting + the plugin for every project; then open
 *                                      Claude Code anywhere and build (cli/setup.mts)
 *   rdv lock    <file> <export>      hold a working function to what it does now (also: locks, relock, lock-add,
 *                                      strength, receipt, dictionary — see cli/locks/locks.mjs and `rdv --help`)
 *   rdv check   <pkgdir>             verify src/ against the held-out oracle + content hashes  (no tokens)
 *   rdv vis     <pkgdir>             (re)generate vis.html from the SIR + manifest             (no tokens)
 *   rdv review  --base <ref> [--head <ref>]  plain-English review of the SIR contract changes between two git refs;
 *                                      exit 1 on a Stop (a tested change without a test change, a rewritten answer …)
 *   rdv lsp     [--stdio]            a language server for .sir files (diagnostics = rdv's own checks, hover, outline …)
 *   rdv audit   [dir] [--json]       declared vs delivered: the real dependency surface (lockfile / node_modules)
 *   rdv resynth <pkgdir> [--unit U]  PREPARE a local rebuild: write ready-to-spawn worker prompts + a plan
 *   rdv resynth <pkgdir> --apply     APPLY the workers' output: grade vs held-out, pick a quorum
 *                                      emission, update src/ + manifest, re-verify (deterministic)
 *   rdv guard <base-lock> <head-lock>  gate a PR's dependency ADDS (npm/pnpm) → green/yellow/red;
 *                                      RED = install hook on a non-established dep. [--reporter github|ado|json]
 *
 * The prepare/apply split is the wiring to the interactive sir-verify skill: a plain CLI cannot spawn
 * Claude Code subagents, so `resynth` (prepare) emits the prompts and the SKILL spawns N `sir-reemitter`
 * workers, then `resynth --apply` does the deterministic selection + manifest update.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync, statSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { resolve, relative, dirname, join } from 'node:path';
import { grade, quorum, hashHex, revive as reviveArg, pinMatches } from './verdict.mts';
import { cmdInit } from './init.mts';
import { cmdDoctor } from './doctor.mts';
import { cmdClaude } from './claude.mts';
import { rdvInfo } from './lib/judge.mts';
import { implementedFeatures, supportedSpec, cmpVer, isVersion, detectFeatures, languagesOf, harnessedLanguages, toolchainOf } from './features.mjs';
import { findTsc, prepareTs } from './lang-ts.mts';
import { parse as parseSir, get as sirGet, canonicalSha } from './sir/sir-parse.mjs';
import { parseSig, vectorSetSha, escapeMarkers, ENCODING as CANONICAL } from './sir/canon.mjs';
import { nativeCaller, resolveExport } from './lang/native.mjs';
import { extensionCases, gradeExtension } from './lang/extension.mjs';   // the ONE js/ts driver, shared with the lab (#162/#163)
import { gradeArtifact } from './lang/grade.mjs';
import * as rustDriver from './lang/rust.mjs';
import { treeSha } from './tree-sha.mjs';
import { validate as validateSir } from './sir/validate.mjs';
import { serve as serveLsp } from './lsp/server.mjs';
import { review as reviewPr, summary as reviewSummary, annotations as reviewAnnotations } from './lsp/pr-review.mjs';
import { runLock, lockReady, LOCK_COMMANDS, LOCK_USAGE } from './locks/locks.mjs';
import { cmdSetup, SETUP_USAGE } from './setup.mts';
import { variantGood } from './words/check/variantGood.mjs';
import { langRung } from './words/check/langRung.mjs';
import { bindingReport } from './words/check/bindingReport.mjs';
import { checkVerdict } from './words/check/checkVerdict.mjs';
import { checkLangs } from './words/main/checkLangs.mjs';
import { npmLockDeps } from './words/guard/npmLockDeps.mjs';
import { pnpmLockDeps } from './words/guard/pnpmLockDeps.mjs';
import { lockDiff } from './words/guard/lockDiff.mjs';
import { guardVerdict } from './words/guard/guardVerdict.mjs';
import { guardIssueLine } from './words/guard/guardIssueLine.mjs';
import { auditTally } from './words/depaudit/auditTally.mjs';
import { needsLabel } from './words/check/needsLabel.mjs';
import { specGate } from './words/check/specGate.mjs';
import { rungCell } from './words/check/rungCell.mjs';
import { unitHead } from './words/check/unitHead.mjs';
import { variantLabel } from './words/check/variantLabel.mjs';
import { heldOutSegs } from './words/check/heldOutSegs.mjs';
import { rungSegs } from './words/check/rungSegs.mjs';
import { langExtraSegs } from './words/check/langExtraSegs.mjs';
import { carriedSegs } from './words/check/carriedSegs.mjs';
import { langGradeRoute } from './words/check/langGradeRoute.mjs';
import { oracleFault } from './words/check/oracleFault.mjs';
import { guardOverall } from './words/guard/guardOverall.mjs';
import { guardHumanLines } from './words/guard/guardHumanLines.mjs';
import { repoOf } from './words/guard/repoOf.mjs';
import { contributorsFromLink } from './words/guard/contributorsFromLink.mjs';
import { auditLines } from './words/depaudit/auditLines.mjs';
import { dispSparse } from './words/check/dispSparse.mjs';
import { visUnitCard } from './words/check/visUnitCard.mjs';
import { flagValue } from './words/shared/flagValue.mjs';
import { flagValues } from './words/main/flagValues.mjs';
import { targetDir } from './words/main/targetDir.mjs';
import { canonicalTally } from './words/check/canonicalTally.mjs';
import { gradeMode } from './words/check/gradeMode.mjs';
import { stateTarget } from './words/check/stateTarget.mjs';
import { oracleDeclared } from './words/check/oracleDeclared.mjs';
import { mainPlan } from './words/main/mainPlan.mjs';
import { resynthUnitReport } from './words/check/resynthUnitReport.mjs';
import { depAuditPlan } from './words/depaudit/depAuditPlan.mjs';
import { checkOpening } from './words/check/checkOpening.mjs';
import { specHalt } from './words/check/specHalt.mjs';
import { checkSteps } from './words/check/checkSteps.mjs';
import { resynthHalt as resynthHaltOf } from './words/check/resynthHalt.mjs';

const sha256 = (path: string) => hashHex(readFileSync(path));
const C = { g: (s: string) => `\x1b[32m${s}\x1b[39m`, r: (s: string) => `\x1b[31m${s}\x1b[39m`,
  y: (s: string) => `\x1b[33m${s}\x1b[39m`, dim: (s: string) => `\x1b[90m${s}\x1b[39m`, b: (s: string) => `\x1b[1m${s}\x1b[22m` };
// A word says what a line holds, piece by piece with the tone of each; the colouring is done here.
const TONE: Record<string, (s: string) => string> = { plain: (s) => s, good: C.g, bad: C.r, dim: C.dim, bold: C.b, warn: C.y,
  goodBold: (s) => C.g(C.b(s)), badBold: (s) => C.r(C.b(s)), warnBold: (s) => C.y(C.b(s)) };
const paint = (segs: { tone: string; text: string }[]): string => segs.map((p) => TONE[p.tone](p.text)).join('');

// a user error, not a crash: main() prints these as one line, never a stack (a missing manifest used to surface as a raw ENOENT trace)
const userError = (msg: string) => Object.assign(new Error(msg), { userFacing: true });
const loadManifest = (dir: string) => {
  const p = resolve(dir, 'sir.manifest.json');
  if (!existsSync(p)) throw userError(`no sir.manifest.json in ${relative(process.cwd(), dir).startsWith('..') ? dir : relative(process.cwd(), dir) || '.'} — point rdv at a rederive package directory (the one holding sir.manifest.json, sir/, oracles/, src/)`);
  try { return JSON.parse(readFileSync(p, 'utf-8')); } catch (e: any) { throw userError(`${relative(process.cwd(), p)} is not valid JSON: ${e.message}`); }
};
const saveManifest = (dir: string, m: any) => writeFileSync(resolve(dir, 'sir.manifest.json'), JSON.stringify(m, null, 2) + '\n');

// What this rdv can actually CHECK. A trust-nothing consumer must not verify against a
// contract format it doesn't fully understand, so anything beyond this halts.
//
// TWO GATES, coarse then fine (SIR_V04_PLAN F.1):
//   1. specVersion — the coarse gate, unchanged. Absent = pre-0.2 (v0.1) legacy, verifies
//      normally. NEWER than SUPPORTED_SPEC halts. This must keep working on its own, because
//      an rdv predating `features` sees only this and has to stay safe.
//   2. features    — the fine gate. A bundle may declare exactly which versioned features it
//      uses; if every one is implemented here, the bundle verifies even when its specVersion
//      is ahead. That turns a partially-built spec version from a cliff into a ramp.
//
// The rule the versions serve: both track what rdv can CHECK, never what the schema has published.
// Both are READ from cli/capabilities.json (via cli/features.mjs, compiled into the bundle) — rdv is a
// consumer of the capability model, not a second hand-kept copy of it. Marking a feature `implemented`
// there is a claim that this verifier implements it.
const SUPPORTED_SPEC: string = supportedSpec();
const IMPLEMENTED_FEATURES: Set<string> = implementedFeatures();
const HARNESSED_LANGUAGES: Set<string> = harnessedLanguages();

// The STRUCTURAL gate, before either declared gate: what the bundle's shape says it carries, read from the manifest
// itself (variant keys, per-language SIR paths), never from its self-declared `features`. A bundle that ships a
// lang:rust variant but under-stamps `features` (or stamps nothing at all) must still halt — otherwise rdv would
// grade a Rust variant through the JS harness, or skip it. Names the missing language AND the missing feature.
// A harnessed language is checkable only where its toolchain resolves (cli/capabilities.json toolchain.toolchains): rdv
// bundles no compiler. js needs nothing; ts needs the consumer's TypeScript. An unlisted language is never ready.
const toolchainReady = (lang: string, dir: string): boolean =>
  lang === 'js' ? true : lang === 'ts' ? findTsc([dir, process.cwd()]) !== null
    : lang === 'rust' ? spawnSync('cargo', ['--version'], { encoding: 'utf-8' }).status === 0 : false;
type Status = { ok: boolean; label: string; missing?: string[]; languages?: string[]; toolchains?: string[]; reason?: string };
// `only` (rdv check --lang): languages outside it are not graded here, so their toolchain is not required — every other gate stands.
const structuralStatus = (m: any, dir: string, only: Set<string> | null = null): Status => {
  try {
    const missing = new Set<string>(), languages = new Set<string>(), toolchains = new Set<string>();
    for (const u of m.units || []) {
      const shape = { variants: u.variants, sirFiles: [u.sir, ...Object.values(u.variants || {}).map((v: any) => v?.sir)].filter(Boolean) };
      for (const f of detectFeatures(shape)) if (!IMPLEMENTED_FEATURES.has(f)) missing.add(f);
      for (const l of languagesOf(shape)) {
        if (!HARNESSED_LANGUAGES.has(l)) languages.add(l);
        else if ((!only || only.has(l)) && !toolchainReady(l, dir)) toolchains.add(l);
      }
    }
    const needs = needsLabel([...missing], [...languages], [...toolchains]);
    if (needs === null) return { ok: true, label: '' };
    return { ok: false, missing: [...missing], languages: [...languages], toolchains: [...toolchains], label: C.r(needs) };
  } catch (e: any) {
    return { ok: false, reason: `malformed bundle: ${e.message}`, label: C.r('malformed bundle') };
  }
};

const specStatus = (m: any, dir: string, only: Set<string> | null = null): Status => {
  const st = structuralStatus(m, dir, only);
  if (!st.ok) return st;
  const v = m.specVersion;
  const wellFormed = isVersion(v);
  const declared: string[] = Array.isArray(m.features) ? m.features : [];
  // fail CLOSED on a version this rdv cannot read: the old comparison read "0.5-rc1" or `true` as 0 and let it through.
  // The fine gate: a declared feature set is authoritative over the version scalar, so a bundle using only implemented
  // features verifies even ahead of SUPPORTED_SPEC.
  const gate = specGate({ version: v === undefined ? null : String(v), shown: String(JSON.stringify(v)), wellFormed, declared, implemented: [...IMPLEMENTED_FEATURES],
    newer: wellFormed && cmpVer(v, SUPPORTED_SPEC) > 0, supported: String(SUPPORTED_SPEC) });
  const label = gate.tone === 'dim' ? C.dim(gate.label) : C.r(gate.label);
  if (gate.missing.length) return { ok: gate.ok, missing: gate.missing, label };
  return gate.reason !== null ? { ok: gate.ok, reason: gate.reason, label } : { ok: gate.ok, label };
};

async function resolveFn(srcAbs: string, name: string) {
  const mod: any = await import(srcAbs);
  return mod[name] ?? mod.run ?? mod.default ?? Object.values(mod).find((x) => typeof x === 'function');
}

// ── trace-oracle verification (mode: "trace") — the injected-boundary adapters live HERE, in the OSS CLI,
// not in the package: a trust-nothing verifier must not run publisher-shipped harness code to check
// publisher code. The package ships only the oracle (args incl. the scripted boundary + expected
// {emitted,result}) and src; the CLI rebuilds the fake boundary and grades. New boundary kinds are added
// to this adapter library. Today: the HTTP transport (net.request/write/end EMIT + injected response). ──
function makeFakeHttp(script: any) {
  const emitted: any[] = [];
  const http = {
    request(opts: any, cb: any) {
      emitted.push({ op: 'request', opts });
      const res: any = { statusCode: script.statusCode, setEncoding() {}, on(ev: string, h: any) { res['_' + ev] = h; return res; } };
      const req: any = {
        on(ev: string, h: any) { req['_' + ev] = h; return req; },
        write(d: any) { emitted.push({ op: 'write', data: String(d) }); return true; },
        end() {
          emitted.push({ op: 'end' });
          queueMicrotask(() => {
            if (script.error) { if (req._error) req._error(new Error(script.error)); return; }
            if (cb) cb(res);
            queueMicrotask(() => { for (const c of (script.chunks || [])) if (res._data) res._data(c); if (res._end) res._end(); });
          });
        },
      };
      return req;
    },
  };
  return { http, emitted };
}

// ── the SCHEDULER boundary (§20: timers + microtasks) + the LIFECYCLE channel (§21) ─────────
// A unit that arms a cancellable resource cannot be audited from outside: once setTimeout belongs to
// the runtime, nobody can tell whether the handle was ever cleared. So the harness owns the timer API
// and records every transition (armed / fired / cancelled), and time only moves when the script says
// `advance`. This is what makes a dropped clearTimer visible: it is a no-op on already-settled state,
// so value and trace stay byte-identical while the resource leaks.
// Proof it earns its keep: experiments/v04-phase2-lifecycle/.
function makeFakeTimers() {
  const events: any[] = [];
  const live = new Map<number, { due: number; fn: Function }>();
  let now = 0, nextId = 1;
  const micro: Function[] = [];
  const api = {
    setTimer(fn: Function, ms: number) { const id = nextId++; live.set(id, { due: now + ms, fn }); events.push({ op: 'armed', id, ms }); return id; },
    clearTimer(id: number) { if (!live.has(id)) return false; live.delete(id); events.push({ op: 'cancelled', id }); return true; },
    schedule(fn: Function) { micro.push(fn); },      // §20's microtask half
    now: () => now,
  };
  // Microtasks run to exhaustion BEFORE each timer callback and again AFTER it — real
  // event-loop semantics, made deterministic. Without this, "the reply's .then chain
  // settled before the timeout fired" would be a fact about machine load rather than
  // about the timeline the oracle scripted.
  function drain(cap = 10000) {
    let n = 0;
    while (micro.length) {
      if (++n > cap) throw new Error('microtask queue did not settle — a scheduling loop');
      (micro.shift() as Function)();
    }
  }
  function advance(ms: number) {
    const target = now + ms;
    for (;;) {
      drain();
      const due = [...live.entries()].filter(([, t]) => t.due <= target).sort((a, b) => a[1].due - b[1].due || a[0] - b[0]);
      if (!due.length) { now = target; drain(); return; }
      const [id, t] = due[0]; now = t.due; live.delete(id); events.push({ op: 'fired', id }); t.fn(); drain();
    }
  }
  // the channel a contract asserts against: the ORDERED transitions plus what was left armed
  const channel = () => ({
    events: events.map((e: any) => (e.op === 'armed' ? `armed(${e.ms}ms)` : e.op)),
    leaked: live.size,
  });
  return { api, advance, channel };
}

// ── §19 PAR: verification over the SPACE of interleavings ────────────────────────────────────
// A concurrent unit's sub-traces settle in an order the runtime picks. To verify over
// interleavings the harness takes that choice away: every deferred completion goes through a
// `gate` the harness resolves, so a SCHEDULE is a list of decisions about which in-flight
// item settles next — and a run becomes a replayable function of that list.
//
// The COVERAGE LADDER is reported, never assumed (SIR_SCHEMA §19): `exhaustive` when the whole
// space was walked, `partial-order-reduction` when independence collapsed it to one
// representative per class, `sampled` when neither was possible. A truncated exploration says
// so — silently checking 500 of 10^12 schedules and printing a checkmark is the failure mode
// this whole channel exists to prevent.
// Proof the explorer is sound: experiments/v04-phase0-pmap/.
function makeGate() {
  const pending = new Map<number, Function>();
  const order: number[] = [];
  let nextId = 1, maxInFlight = 0;
  // §22 LIVENESS: the refinement check is a SAFETY property (the ring invents no
  // outcome the original couldn't). It says nothing about whether the ring keeps
  // moving, and a ring has exactly two ways to stop: the token is LOST (nobody
  // holds it -> the unit halts, producing no outcome at all, which an outcome-set
  // comparison reads as "no outcomes" rather than as a bug) or DUPLICATED (two
  // actors hold it -> the ring silently degenerates into the free unit and its
  // determinism was a coincidence). Both are invisible on the value channel —
  // proven in experiments/v04-phase4-ring/verify-live.mjs, where all three units
  // return the same correct output.
  const tokenEvents: any[] = [];
  const holders = new Set<any>();
  let maxHolders = 0;
  const mark = () => { if (holders.size > maxHolders) maxHolders = holders.size; };
  const api = {
    // the unit calls this for each concurrent slot; the harness decides when it settles
    open(value: any) {
      const id = nextId++;
      return new Promise((resolve) => {
        pending.set(id, () => resolve(value));
        if (pending.size > maxInFlight) maxInFlight = pending.size;
      });
    },
    inFlight: () => [...pending.keys()],
    token: {
      take(who: any) { holders.add(who); mark(); tokenEvents.push(`held(${who})`); },
      pass(from: any, to: any) { holders.delete(from); holders.add(to); mark(); tokenEvents.push(`passed(${from}->${to})`); },
      release(who: any) { holders.delete(who); tokenEvents.push(`released(${who})`); },
    },
  };
  function settle(id: number) { const r = pending.get(id); if (!r) return false; pending.delete(id); order.push(id); r(); return true; }
  const tokenChannel = () => (tokenEvents.length ? {
    events: tokenEvents, maxConcurrentHolders: maxHolders, stillHeld: [...holders],
    mutualExclusion: maxHolders <= 1, returned: holders.size === 0,
  } : null);
  return { api, settle, order, tokenChannel, stats: () => ({ maxInFlight }) };
}

async function runOneSchedule(fn: any, args: any[], decisions: number[]) {
  const gate = makeGate();
  const branches: number[] = [];
  let settledCall = false;
  const call = Promise.resolve(fn(...args, gate.api))
    .then((v: any) => { settledCall = true; return v; },
          (e: any) => { settledCall = true; return { __throw: String(e?.message ?? e) }; });
  let step = 0, halted = false;
  for (;;) {
    await new Promise((r) => setImmediate(r));
    const candidates = gate.api.inFlight();
    if (!candidates.length) {
      // No work in flight. Either the unit finished, or it is waiting on something
      // nobody will ever deliver — a deadlock, which is what a lost token looks
      // like from outside. Reporting it beats hanging on the await below.
      if (settledCall) break;
      halted = true; break;
    }
    branches.push(candidates.length);
    gate.settle(candidates[Math.min(decisions[step] ?? 0, candidates.length - 1)]);
    step++;
  }
  const result = halted ? { __halted: true } : await call;
  return { result, order: gate.order, branches, halted, token: gate.tokenChannel(), ...gate.stats() };
}

async function runPar(fn: any, args: any[], plan: any = {}) {
  const cap = plan.cap ?? 2000;
  const runs: any[] = [];
  let truncated = false;
  async function walk(prefix: number[]) {
    if (runs.length >= cap) { truncated = true; return; }
    const r = await runOneSchedule(fn, args, prefix);
    if (prefix.length >= r.branches.length) { runs.push(r); return; }
    for (let i = 0; i < r.branches[prefix.length]; i++) await walk([...prefix, i]);
  }
  await walk([]);
  const outcomes = new Set(runs.map((r) => JSON.stringify([r.result, r.maxInFlight])));
  // POR: independent sub-traces collapse to one class — CHECKED, not assumed, before it is
  // used to justify a single representative
  const rung = truncated ? (outcomes.size === 1 ? 'partial-order-reduction' : 'sampled') : 'exhaustive';
  return {
    result: runs[0]?.result,
    par: { schedules: runs.length, exhaustive: !truncated, outcomeClasses: outcomes.size,
           maxInFlight: Math.max(...runs.map((r) => r.maxInFlight)), rung },
  };
}

// ── §22 RING: token-coordinated concurrency, checked as a REFINEMENT ─────────────────────────
// A ring is a single circulating permission — only the holder acts — which collapses the
// interleaving space to one schedule per token order. The property that makes that sound is a
// refinement relation: R_ring ⊆ R_free. A ring may DROP outcomes; it may never INVENT one.
//
// R_free is an ORACLE INPUT, not something rdv can compute here: it comes from the retained
// original at normalization time (§22's "recognize or impose"), stamped into the plan. rdv
// explores the RING unit's own space, then decides:
//   sound       — every ring outcome is a legal free outcome (else the "ring" changed behavior)
//   relation    — `preserving` when R_ring = R_free (a recognized ring),
//                 `refinement` when R_ring ⊂ R_free (an imposed one — which must be DOCUMENTED,
//                 because silently narrowing a unit's behavior is how a verifier lies politely)
// Proof: experiments/v04-phase4-ring/.
async function runRing(fn: any, args: any[], plan: any = {}) {
  const cap = plan.cap ?? 2000;
  const runs: any[] = [];
  let truncated = false;
  async function walk(prefix: number[]) {
    if (runs.length >= cap) { truncated = true; return; }
    const r = await runOneSchedule(fn, args, prefix);
    if (prefix.length >= r.branches.length) { runs.push(r); return; }
    for (let i = 0; i < r.branches[prefix.length]; i++) await walk([...prefix, i]);
  }
  await walk([]);
  const outcomes = [...new Set(runs.map((r) => JSON.stringify(r.result)))].sort();
  const free: string[] = plan.freeOutcomes ?? [];
  const sound = free.length ? outcomes.every((o) => free.includes(o)) : null;
  const relation = !free.length ? 'unknown'
    : !sound ? 'NOT-A-REFINEMENT'
    : outcomes.length === free.length ? 'preserving' : 'refinement';
  // liveness: safety says the ring invents nothing; this says it keeps moving
  const tokens = runs.map((r) => r.token).filter(Boolean);
  const liveness = tokens.length ? {
    observed: true,
    mutualExclusion: tokens.every((t: any) => t.mutualExclusion),
    returned: tokens.every((t: any) => t.returned),
    halted: runs.some((r) => r.halted),
    events: tokens[0].events,
  } : { observed: false, halted: runs.some((r) => r.halted) };
  return {
    result: runs[0]?.result,
    ring: { outcomes, schedules: runs.length, exhaustive: !truncated,
            freeOutcomes: free.length, sound, relation,
            drops: free.length ? free.length - outcomes.length : null,
            liveness },
  };
}

async function runTrace(fn: any, args: any[]) {
  const [a0, a1, script] = args;                                  // last arg = the scripted boundary
  const { http, emitted } = makeFakeHttp(script || {});
  const timers = makeFakeTimers();
  // A unit that arms timers takes them from the boundary; one that doesn't never touches
  // `.timers`, and its lifecycle channel is simply empty — so this is additive, not a new
  // calling convention. `script.advance` drives virtual time after the call is launched.
  (http as any).timers = timers.api;
  let result: any;
  try {
    const call = Promise.resolve(fn(a0, a1, http));
    // drain pending macrotasks+microtasks (the scripted reply lands through nested
    // queueMicrotask) BEFORE moving virtual time, so a scripted "reply wins the race"
    // is exactly that and not a flush artifact
    for (const ms of (script?.advance || [])) {
      await new Promise((r) => setImmediate(r));
      timers.advance(ms);
    }
    result = await Promise.race([
      call,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: never resolved')), 800)),
    ]);
  } catch (e: any) { result = { __throw: String((e && e.message) || e) }; }
  const lifecycle = timers.channel();
  // omit the channel entirely for units that arm nothing, so existing trace oracles
  // grade byte-identically to before (no expectation appears where none was stamped)
  return lifecycle.events.length ? { emitted, result, lifecycle } : { emitted, result };
}

// Oracle args may carry non-JSON values the build encoded (RegExp/Set/Map/Uint8Array flatten under
// JSON.stringify; bigint THROWS; undefined/NaN/±Infinity -> null; boxed primitives lose class). A trust-nothing
// verifier must reconstruct the EXACT call, so revive them before grading. Tags: { __t:
// 'regex'|'bigint'|'num'|'undef'|'boxed'|'set'|'map'|'u8', ... } — kept in lockstep with the factory codec
// (orchestrator/lib/codec.mjs). Recursive + idempotent on plain values.
const reviveArgs = (args: any[]) => (args || []).map(reviveArg);
function dispArg(v: any): string {
  if (typeof v === 'bigint') return `${v.toString()}n`;
  if (v && typeof v === 'object') {
    if (v.__t === 'undef') return 'undefined';
    if (v.__t === 'regex') return `/${v.source}/${v.flags}`;
    if (v.__t === 'bigint') return `${v.v}n`;
    if (v.__t === 'num') return `${v.v}`;
    if (v.__t === 'boxed') return `new ${v.k}(${dispArg(v.v)})`;
    if (v.__t === 'set') return `new Set([${(v.values || []).map(dispArg).join(', ')}])`;
    if (v.__t === 'map') return `new Map([${(v.entries || []).map(([k, val]: any[]) => `[${dispArg(k)}, ${dispArg(val)}]`).join(', ')}])`;
    if (v.__t === 'u8') return `${v.buf ? 'Buffer' : 'Uint8Array'}.from([${(v.bytes || []).join(', ')}])`;
    if (v.__t === 'sparse') return dispSparse((v.entries || []).map(([index, val]: any[]) => ({ index, shown: dispArg(val) })), typeof v.length === 'number' ? v.length : 0);
  }
  if (Array.isArray(v)) return `[${v.map(dispArg).join(', ')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).map((k) => JSON.stringify(k) + ': ' + dispArg(v[k])).join(', ')}}`;
  return JSON.stringify(v);
}

// `observe` (SIR v0.2 §11): how the call's behavior is read.
//   'value'        — the return value (default; legacy/back-compat — every pre-0.2 oracle)
//   'result+post'  — KIND STATE: { result, post } where post = the (mutated) args. Required for return≠post
//                    units (pullat-class) whose mutation is invisible to return-only grading; harmless-correct
//                    for mutate-and-return units (result===post). The oracle's expecteds are stamped to match.
//   trace mode is handled separately (injected boundary).
async function gradeVs(srcAbs: string, name: string, vectors: any[], mode = 'vectors', observe = 'value') {
  const fn = await resolveFn(srcAbs, name);
  const gots: any[] = [];
  const how = gradeMode(mode ?? null, observe ?? null);
  for (const v of vectors) {
    const args = reviveArgs(v.args);                       // fresh per vector → one call's mutation can't poison the next
    try {
      if (how === 'ring') gots.push(await runRing(fn, args.slice(0, -1), args[args.length - 1]));
      else if (how === 'par') gots.push(await runPar(fn, args.slice(0, -1), args[args.length - 1]));
      else if (how === 'trace') gots.push(await runTrace(fn, args));
      else if (how === 'post') { const result = await fn(...args); gots.push({ result, post: args }); }
      else gots.push(await fn(...args));
    } catch (e: any) { gots.push({ __throw: String(e?.message ?? e) }); }
  }
  return grade(gots, vectors);
}

// Carried data (constant tables shipped verbatim): verify the content hash AND re-run the independent-authority
// assertions on the SHIPPED module — a trust-nothing consumer confirms the bytes match a PUBLISHED standard,
// not the publisher. A carried module with no assertions is NOT independently verifiable -> fails.
async function checkCarried(dir: string, carriedData: any[]) {
  if (!carriedData || !carriedData.length) return { ok: true, report: [] as any[] };
  const report: any[] = []; let ok = true;
  for (const cd of carriedData) {
    const p = resolve(dir, cd.file);
    const hashOk = pinMatches(sha256(p), cd.sha256);
    const assertions = cd.authority?.assertions || [];
    let authOk = false;
    if (assertions.length) {
      try {
        const m: any = await import(p);
        const names = Object.keys(m).filter((k) => k !== 'default');
        const vals = names.map((k) => m[k]);
        authOk = assertions.every((a: any) => {
          let got: any; try { got = Function(...names, '"use strict"; return (' + a.expr + ');')(...vals); } catch { return false; }
          return JSON.stringify(got) === JSON.stringify(a.equals);
        });
      } catch { authOk = false; }
    }
    ok = ok && hashOk && authOk;
    report.push({ file: cd.file, hashOk, authOk, attested: assertions.length > 0 });
  }
  return { ok, report };
}

// One fidelity variant (or the implicit single `package` variant): grade its src against its oracle + verify hashes.
async function checkVariant(dir: string, name: string, v: any) {
  const paths = { oracle: resolve(dir, v.oracle), src: resolve(dir, v.src), sir: resolve(dir, v.sir), spec: v.spec ? resolve(dir, v.spec) : '' };
  const shaOk = (file: string, want: string | undefined) => pinMatches(sha256(file), want);
  const oracle = JSON.parse(readFileSync(paths.oracle, 'utf-8'));
  // Grade the SAME export the oracle was stamped against. A unit whose graded seam is a NAMED export (its unit
  // name != exportName, or a data-object/builder seam exposed under a named export) won't resolve under the unit
  // name — gradeVs would fall through to the non-matching default export and mis-grade. Fall back to the unit
  // name when no exportName is recorded (the existing default-export units; back-compat).
  const g = await gradeVs(paths.src, oracle.exportName ?? name, oracle.heldout || oracle.vectors, oracle.mode, oracle.observe);
  const carried = await checkCarried(dir, v.carriedData);
  const sd = { src: shaOk(paths.src, v.srcSha256), oracle: shaOk(paths.oracle, v.oracleSha256), sir: shaOk(paths.sir, v.sirSha256), spec: !paths.spec || shaOk(paths.spec, v.specSha256) };
  return { frozen: (oracle.vectors || []).length, ...g, sd, hashes: sd.src && sd.oracle && sd.sir && sd.spec, carriedOk: carried.ok, carriedReport: carried.report };
}

// v0.5 §23b: a `lang:<id>` variant — the unit in a target language, graded against the SAME primary oracle through a
// verifier-owned driver. Before any grading: the language file must be BOUND to this unit's primary (its PRIMARY-SHA256 ==
// the canonical sha of the primary == the variant's primarySha256) and declare its own language. Rungs, honestly:
// type-checked (ts: tsc --strict + SIG conformance + the any-ban; js cannot earn it) -> harness-verified (held-out full).
// cross-verified / oracle-anchored are not checked by this rdv, so a claim of either is reported, never echoed as earned.
const srcSha = (p: string) => statSync(p).isDirectory() ? treeSha(p) : sha256(p);

// The SIG (and STATE) of the PRIMARY, in the abstract types every language's driver marshals from.
function primarySig(primaryText: string) {
  const ast = parseSir(primaryText).ast; const sigD = sirGet(ast, 'SIG');
  if (!sigD) throw new Error('the primary declares no SIG');
  const sig: any = parseSig([sigD.args, ...sigD.cont].join(' '));
  const st = sirGet(ast, 'STATE'); if (st) { const target = stateTarget(st.args, sig.args.map((a: any) => a.name));
    if (target === null) throw new Error(`STATE must read 'STATE mutates <arg>' naming a SIG argument: ${st.args}`); sig.state = target; }
  return { sig, declaredOracle: oracleDeclared(sirGet(ast, 'ORACLE')?.args ?? '') };
}
// Grade a lang:<id> artifact on the CANONICAL oracle (sir-canonical-v1: typed values, f64 by bits, no tolerance) through the
// language's verifier-owned driver. Works in a scratch directory: rdv never writes into the bundle it checks.
async function gradeCanonical(lang: string, u: any, srcPath: string, sigLine: string, oracle: any, primaryText: string, ext: any = null) {
  const vsha = vectorSetSha(oracle); const { sig, declaredOracle } = primarySig(primaryText);
  const inFile = oracle.canonicalSha256;   // counts only when it is text; whatever it holds is still shown as written
  const fault = oracleFault(vsha, typeof inFile === 'string' ? inFile : null, String(inFile), declaredOracle ?? null);
  if (fault !== null) return { fault };
  const work = mkdtempSync(join(tmpdir(), `rdv-${lang}-`)); let prepared: any; let ts: any = null;
  try {
    if (lang === 'js') prepared = { typeCheck: { applicable: false, ok: null, report: '' }, callBatch: nativeCaller(await resolveExport(srcPath, sigLine)) };
    else if (lang === 'ts') {
      ts = prepareTs(findTsc([dirname(srcPath), process.cwd()])!, srcPath, sigLine);
      prepared = { typeCheck: { applicable: true, ...ts.typeCheck }, callBatch: ts.emitted ? nativeCaller(await resolveExport(ts.emitted, sigLine))
        : async () => { throw new Error('tsc emitted nothing'); } };
    } else if (lang === 'rust') {
      const crate = join(work, 'rust', 'emit'); cpSync(srcPath, crate, { recursive: true, filter: (p) => p !== join(srcPath, 'target') && !p.startsWith(join(srcPath, 'target') + '/') });   // the crate-root target/ only, as treeSha
      prepared = await rustDriver.prepare(crate, { unit: u.name, labRoot: work, sig, carried: null });
    } else throw new Error(`lang:${lang} has no driver in this rdv`);
    // a failed type-check can leave nothing runnable (no harness binary, no emitted JS): report the failed rung, never crash
    let g: any;
    try { g = await gradeArtifact(prepared, oracle, sig); }
    catch (e: any) { if (prepared.typeCheck.applicable && !prepared.typeCheck.ok) return { g: { pass: 0, total: oracle.heldout.length, full: false, miss: [], narrowed: 0, firstMiss: null },
      typeCheck: { ok: false, report: prepared.typeCheck.report } }; throw e; }
    // the js ENVELOPE EXTENSION (#164): graded through the SAME prepared artifact, its misses named, and `full` needs both slices
    let xg: any = null; if (ext) { try { xg = await gradeExtension(prepared, extensionCases(ext, sig), sig); } catch (e: any) { if (e.verifierFault) return { fault: e.message }; throw e; } }
    const slice = (t: any) => ({ heldoutPass: t.counts.heldout.pass, heldoutRan: t.counts.heldout.ran, frozenPass: t.counts.frozen.pass, frozenRan: t.counts.frozen.ran,
      heldoutNarrowed: t.counts.heldout.narrowed ?? 0, frozenNarrowed: t.counts.frozen.narrowed ?? 0, exact: !!t.exact, missNames: t.allMisses.map((m: any) => String(m.name)) });
    const tally = canonicalTally(slice(g), xg ? slice(xg) : null);
    return { ext: tally.ext,
      g: { pass: tally.pass, total: tally.total, full: tally.full, miss: tally.miss, narrowed: tally.narrowed,
      frozenTally: g.frozen, firstMiss: g.misses[0] ?? (xg?.misses?.[0] ?? null) }, typeCheck: prepared.typeCheck.applicable ? { ok: !!prepared.typeCheck.ok, report: prepared.typeCheck.report } : null };
  } finally { ts?.cleanup(); rmSync(work, { recursive: true, force: true }); }
}

async function checkLangVariant(dir: string, u: any, lang: string, v: any) {
  const shaOk = (file: string, want: string | undefined) => pinMatches(srcSha(file), want);
  const langPath = resolve(dir, v.sir), oraclePath = resolve(dir, v.oracle), srcPath = v.src ? resolve(dir, v.src) : '';
  const ast = parseSir(readFileSync(langPath, 'utf-8')).ast;
  const primaryText = readFileSync(resolve(dir, u.sir), 'utf-8'); const primaryCanon = canonicalSha(primaryText);
  const bound = sirGet(ast, 'PRIMARY-SHA256')?.args ?? null, declared = sirGet(ast, 'LANG')?.args ?? null;
  // the manifest's pin counts only when it is text; whatever it holds is still shown as written
  const binding = bindingReport(declared, lang, bound, primaryCanon, typeof v.primarySha256 === 'string' ? v.primarySha256 : null, String(v.primarySha256));
  const oracle = JSON.parse(readFileSync(oraclePath, 'utf-8'));
  const canonical = oracle.encoding === CANONICAL;
  const held = oracle.heldout || oracle.vectors;
  const sd = { src: !srcPath || shaOk(srcPath, v.srcSha256), oracle: shaOk(oraclePath, v.oracleSha256), sir: shaOk(langPath, v.langSha256 ?? v.sirSha256), spec: true };
  const base = { lang, binding, claimed: v.verified?.rung ?? null, frozen: ((canonical ? oracle.frozen : oracle.vectors) || []).length, sd, hashes: sd.src && sd.oracle && sd.sir };
  // carried data reaches a JS artifact as an attested module; a typed artifact's binding to it (generated declarations) is not
  // built in rdv yet — refuse rather than grade a variant whose tables were never checked
  const carried = !!v.carriedData?.length;
  const plan = langGradeRoute({ lang, carried, hasSrc: !!srcPath, canonical, oracle: String(v.oracle), canonicalName: CANONICAL });
  // a Rust artifact cannot be graded on untyped JS values: the shared oracle must be canonical (§10 sir-canonical-v1)
  const ungraded = (note: string | null, more: any = {}) => ({ ...base, ...more, pass: 0, total: held.length, full: false, miss: [] as string[], typeCheck: null, rung: 'none', carriedOk: true, carriedReport: [], note });
  const sigD = sirGet(ast, 'SIG'); const sigLine = sigD ? [sigD.args, ...sigD.cont].join(' ') : '';
  // one grader per route (langGradeRoute, a held word, chose it): each answers the finished result (done) or what it graded
  type Graded = { done: any } | { g: any; typeCheck: { ok: boolean; report: string } | null };
  const GRADE: Record<string, () => Promise<Graded>> = {
    refuse: async () => ({ done: { ...ungraded(plan.note), carriedOk: !carried } }),
    'spec-only': async () => ({ done: { ...base, pass: 0, total: 0, full: true, miss: [] as string[], typeCheck: null, rung: 'spec-only', carriedOk: true, carriedReport: [] } }),
    canonical: async () => {
      // the extension file is pinned by the manifest like the shared oracle: a variant that names one must ship it unaltered
      const ep = v.extensionOracle ? resolve(dir, v.extensionOracle) : '';
      if (ep && (!existsSync(ep) || !shaOk(ep, v.extensionOracleSha256))) return { done: ungraded(`extension oracle ${v.extensionOracle} missing or altered`, { sd: { ...sd, oracle: false }, hashes: false }) };
      const c: any = await gradeCanonical(lang, u, srcPath, sigLine, oracle, primaryText, ep ? JSON.parse(readFileSync(ep, 'utf-8')) : null);
      return c.fault ? { done: ungraded(`ORACLE FAULT: ${c.fault}`) } : { g: c.g, typeCheck: c.typeCheck };
    },
    js: async () => ({ g: await gradeVs(srcPath, oracle.exportName ?? u.name, held, oracle.mode, oracle.observe), typeCheck: null }),
    ts: async () => {
      const tsc = findTsc([dir, process.cwd()]);
      if (!tsc) throw new Error('lang:ts reached grading without a TypeScript compiler');   // the structural gate halts first
      const prep = prepareTs(tsc, srcPath, sigLine);
      try {
        return { typeCheck: prep.typeCheck, g: prep.emitted ? await gradeVs(prep.emitted, oracle.exportName ?? u.name, held, oracle.mode, oracle.observe)
          : { pass: 0, total: held.length, full: false, miss: ['(tsc emitted nothing)'] } };
      } finally { prep.cleanup(); }
    },
    unharnessed: async () => { throw new Error(`lang:${lang} reached grading in an rdv that does not harness it`); },
  };
  const graded: any = await GRADE[plan.route]();
  if ('done' in graded) return graded.done;
  const g = graded.g, typeCheck = graded.typeCheck;
  // no rung on a broken binding: the artifact was graded against a contract its language file was not written for
  const rung = langRung(binding, typeCheck, !!g.full);
  return { ...base, ...g, typeCheck, rung, carriedOk: true, carriedReport: [] };
}

// A v0.5 bundle (specVersion >= 0.5, or any unit carrying a lang: variant) is held to the STRICT v0.5 rules the lab lints at pack
// (cli/sir/validate.mjs: E_COMMENT, register, leak, pin, binding, oracle-sha …) — re-checked consumer-side, never trusted from pack.
const isV05 = (m: any) => (isVersion(m.specVersion) && cmpVer(m.specVersion, '0.5') >= 0) || (m.units || []).some((u: any) => Object.keys(u.variants || {}).some((k) => k.startsWith('lang:')));
const lintV05 = (dir: string, u: any) => validateSir(dir, { mode: 'strict', unit: u.name });

const variantOk = (x: any): boolean => variantGood({ full: !!x.full, hashes: !!x.hashes, carriedOk: !!x.carriedOk, typeCheckOk: x.typeCheck?.ok ?? null, bindingOk: x.binding?.ok ?? null });

// v0.2 §12: a unit may carry a `variants` map (package | spec | …), each independently verified against its own
// anchor. Absence ⇒ ONE implicit `package` variant from the unit's own fields (back-compat — the 218 shipped units).
async function checkUnit(dir: string, u: any, only: Set<string> | null = null) {
  const entries: [string, any][] = u.variants ? Object.entries(u.variants) : [['package', u]];
  const variants: any[] = [], skipped: string[] = [];
  for (const [vname, v] of entries) if (only && vname.startsWith('lang:') && !only.has(vname.slice(5))) skipped.push(vname); else variants.push({ variant: vname, anchor: v.anchor ?? null,
    ...(vname.startsWith('lang:') ? await checkLangVariant(dir, u, vname.slice(5), v) : await checkVariant(dir, u.name, v)) });
  return { name: u.name, kind: u.kind, sig: u.sig, variants, skipped, ok: variants.every(variantOk) };
}

// `only` = rdv check --lang js[,ts…]: an explicit, partial check — the named languages are graded in full and every other
// lang: variant is reported NOT CHECKED (never "verified"). Without it, a missing toolchain halts the whole check (fail closed).
async function cmdCheck(dir: string, only: Set<string> | null = null) {
  // gather: the manifest, the languages it carries, and whether this rdv and this machine can check it
  const m = loadManifest(dir);
  const carried = [...new Set<string>((m.units || []).flatMap((u: any) => Object.keys(u.variants || {}).filter((k) => k.startsWith('lang:')).map((k) => k.slice(5))))];
  const langHalt = checkOpening(only ? [...only] : null, carried);
  const sv: Status = langHalt === null ? specStatus(m, dir, only) : { ok: false, label: '' };
  let ok = true; const strict = isV05(m); const skippedAll = new Set<string>();
  // plan: the steps in order (checkSteps, a held word); a step that answers a number ends the check with that exit code
  const STEPS: Record<string, () => Promise<number | void> | number | void> = {
    bareHead: () => console.log(`${C.b('rdv check')}  ${m.name}@${m.version}`),
    haltLang: () => { console.log(C.r(`\n  HALTED — ${langHalt}.`)); return 1; },
    head: () => console.log(`${C.b('rdv check')}  ${m.name}@${m.version}   ${C.dim('source: ' + m.provenance.source)}   ${sv.label}`),
    // name the missing FEATURE when the bundle declared one — "upgrade rdv" is not actionable, "your rdv lacks par-interleaving" is
    haltSpec: () => {
      const toolchains = sv.toolchains ?? [];
      const halt = specHalt({ missing: sv.missing ?? [], languages: sv.languages ?? [], toolchains, hints: toolchains.map((l) => toolchainOf(l)?.hint ?? l), implemented: [...IMPLEMENTED_FEATURES], harnessed: [...HARNESSED_LANGUAGES],
        reason: sv.reason ?? null, specVersion: String(m.specVersion), supportedSpec: String(SUPPORTED_SPEC), carried, dirShown: relative(process.cwd(), dir) || '.' });
      console.log(C.r(halt.halted) + (halt.orCheck !== null ? C.dim(halt.orCheck) : '')); return 1;
    },
    units: () => checkUnits(),
    verdict: () => checkEnd(),
  };
  for (const step of checkSteps(langHalt, sv.ok)) { const code = await STEPS[step](); if (typeof code === 'number') return code; }
  return 0;

  // every unit, graded and printed; and the verdict over them all
  async function checkUnits() { for (const u of m.units) await checkOne(u); }
  function checkEnd(): number {
    /* resynth halts on v0.5 bundles: the failed line never points a user at a command that refuses */
    const verdict = checkVerdict({ ok, only: only ? [...only] : null, skipped: [...skippedAll], v05: !!isV05(m), dirShown: relative(process.cwd(), dir) || '.' });
    console.log({ partial: C.y, verified: C.g, failed: C.r }[verdict.tone](verdict.text));
    return verdict.code;
  }
  async function checkOne(u: any) {
    const r = await checkUnit(dir, u, only);
    const lint = strict ? lintV05(dir, u) : null; if (lint && !lint.ok) r.ok = false;   // a lint error FAILS the unit, whatever it grades
    ok = ok && r.ok;
    const single = r.variants.length === 1 && r.variants[0].variant === 'package';   // back-compat: render exactly as v0.1
    const linted = lint ? { ok: !!lint.ok, errors: lint.errors.map((e: any) => ({ code: String(e.code), where: String(e.where), line: e.line ? String(e.line) : null, msg: e.msg ? String(e.msg) : null })) } : null;
    for (const line of unitHead(r.ok, String(r.name), String(r.sig), linted)) console.log(paint(line));
    for (const v of r.variants) {
      const vgood = variantOk(v);
      console.log('     ' + paint(variantLabel(single, vgood, String(v.variant), v.anchor ? String(v.anchor.kind) : null, v.anchor?.ref ? String(v.anchor.ref) : null)) +
        paint(heldOutSegs({ good: vgood, pass: v.pass, total: v.total, miss: v.miss, hashes: !!v.hashes, src: !!v.sd.src, oracle: !!v.sd.oracle, sir: !!v.sd.sir, spec: !!v.sd.spec, frozen: v.frozen, kind: String(r.kind) })));
      if (v.lang) {
        const rc = rungCell(v.rung, v.claimed);
        console.log(paint(rungSegs(v.rung, rc.tone, rc.note, !!v.binding.ok, v.binding.report)) + paint(langExtraSegs({
          typeCheck: v.typeCheck ? { ok: !!v.typeCheck.ok, report: String(v.typeCheck.report) } : null, note: v.note ? String(v.note) : null, narrowed: v.narrowed || 0, lang: String(v.lang),
          firstMiss: v.firstMiss ? { args: v.firstMiss.args.join(', '), expected: String(v.firstMiss.expected), got: String(v.firstMiss.got) } : null })));
      }
      const carriedLine = carriedSegs(!!v.carriedOk, v.carriedReport.map((c: any) => ({ file: String(c.file), hashOk: !!c.hashOk, authOk: !!c.authOk, attested: !!c.attested })));
      if (carriedLine.length) console.log(paint(carriedLine));
    }
    for (const s of r.skipped) { skippedAll.add(s); console.log(`     ${C.y('– ')}${C.b(s)}  ${C.y('NOT CHECKED')}${C.dim(' (--lang)')}`); }
  }
}

function buildPrompt(dir: string, u: any, outPath: string) {
  const spec = readFileSync(resolve(dir, u.spec ?? u.sir), 'utf-8').trim();   // a pre-0.2 unit may carry only its sir/
  const oracle = JSON.parse(readFileSync(resolve(dir, u.oracle), 'utf-8'));
  const worked = (oracle.vectors || []).map((v: any) =>
    `  ${u.name}(${(v.args || []).map(dispArg).join(', ')}) -> ${JSON.stringify(v.expected)}`).join('\n');
  return `Unit \`${u.name}\`  signature: ${u.sig}

Spec:
${spec}

Reconstruct an implementation from the spec + the FROZEN ORACLE below (worked input->output;
authoritative — reproduce quirks exactly). You will be scored on FRESH held-out inputs you cannot see.

FROZEN ORACLE:
${worked}

The original source is NOT available and you must NOT look for it (this is an original-deleted
re-emit). Write a self-contained module exporting \`${u.name}\` to EXACTLY: ${outPath}
Then report the path and byte size.`;
}

// v0.5 language variants (a primary sir/<unit>.sir + sir/<unit>.<lang>.sir, a canonical oracle, a driver per language) are not
// re-derivable by this resynth, which knows only the v0.1-v0.4 single-spec unit (u.spec + u.oracle, graded through gradeVs). HALT
// with the way forward rather than crash on the missing u.spec (or, worse, rebuild one language and stamp it as the unit).
const resynthHalt = (m: any): string | null =>
  resynthHaltOf(!!isV05(m), (m.units || []).map((u: any) => ({ name: String(u.name), spec: !!(u.spec ?? u.sir), oracle: !!u.oracle, src: !!u.src })));

function cmdResynthPrepare(dir: string, unitName: string | null, n: number) {
  const m = loadManifest(dir);
  const halt = resynthHalt(m); if (halt) { console.log(`${C.b('rdv resynth')}  ${m.name}\n${C.r(`\n  HALTED — ${halt}.`)}`); return 1; }
  const units = (unitName ? m.units.filter((u: any) => u.name === unitName) : m.units);
  if (!units.length) { console.log(C.r(`no unit '${unitName}' in ${m.name}`)); return 1; }
  const plan: any = { pkg: m.name, n, units: [] };
  for (const u of units) {
    const rdir = resolve(dir, '.resynth', u.name);
    mkdirSync(rdir, { recursive: true });
    const outs: string[] = [];
    for (let k = 1; k <= n; k++) {
      const outAbs = resolve(rdir, `emit_${k}.ts`);
      writeFileSync(resolve(rdir, `prompt_${k}.txt`), buildPrompt(dir, u, outAbs));
      outs.push(relative(dir, outAbs));
    }
    plan.units.push({ unit: u.name, sig: u.sig, n, promptDir: relative(dir, rdir), emits: outs, heldoutFrom: u.oracle });
  }
  writeFileSync(resolve(dir, '.resynth', 'plan.json'), JSON.stringify(plan, null, 2));
  console.log(`${C.b('rdv resynth (prepare)')}  ${m.name}   n=${n}`);
  for (const pu of plan.units) {
    console.log(`  ${C.dim('•')} ${C.b(pu.unit)} ${C.dim(pu.sig)} → ${n} prompts in ${C.y(pu.promptDir)}/prompt_{1..${n}}.txt`);
  }
  console.log(C.dim(`\n  AGENT (sir-verify skill): spawn one \`sir-reemitter\` per prompt_K.txt IN PARALLEL`));
  console.log(C.dim(`  (Write-only, original-deleted), each writing to its emit_K.ts path. Then:`));
  console.log(`     ${C.b(`rdv resynth ${relative(process.cwd(), dir) || '.'} --apply${unitName ? ' --unit ' + unitName : ''}`)}`);
  console.log(C.dim(`  which grades each emission on the HELD-OUT set, requires quorum (>=2 full), copies the`));
  console.log(C.dim(`  winner into src/, and updates the manifest srcSha256. plan: .resynth/plan.json`));
  return 0;
}

async function cmdResynthApply(dir: string, unitName: string | null) {
  const m = loadManifest(dir);
  const halt = resynthHalt(m); if (halt) { console.log(`${C.b('rdv resynth --apply')}  ${m.name}\n${C.r(`\n  HALTED — ${halt}.`)}`); return 1; }
  const units = (unitName ? m.units.filter((u: any) => u.name === unitName) : m.units);
  let ok = true;
  for (const u of units) {
    const rdir = resolve(dir, '.resynth', u.name);
    const emits = existsSync(rdir) ? readdirSync(rdir).filter((f) => /^emit_\d+\.ts$/.test(f)).sort() : [];
    // what is reported for a unit, and whether its rebuild is applied, is the word resynthUnitReport
    if (!emits.length) { for (const l of resynthUnitReport({ name: String(u.name), dir: relative(dir, rdir), graded: [], hasQuorum: false, fullCount: 0 }).lines) console.log(paint(l)); ok = false; continue; }
    const oracle = JSON.parse(readFileSync(resolve(dir, u.oracle), 'utf-8'));
    const held = oracle.heldout || oracle.vectors;
    const graded: any[] = [];
    // Grade exactly as `rdv check` will: the oracle's stamped export, mode and observe channel. Grading by unit
    // NAME as plain vectors misgraded every named-export, trace, STATE, PAR and ring unit (W.0c) — the same bug
    // class checkVariant already fixed.
    for (const f of emits) graded.push({ f, ...(await gradeVs(resolve(rdir, f), oracle.exportName ?? u.name, held, oracle.mode, oracle.observe)) });
    const q = quorum(graded, 2);
    const report = resynthUnitReport({ name: String(u.name), dir: relative(dir, rdir), graded: graded.map((g) => ({ file: g.f, full: !!g.full, pass: g.pass, total: g.total })), hasQuorum: !!q.hasQuorum, fullCount: q.fullCount });
    for (const l of report.lines) console.log(paint(l));
    if (!report.apply) { ok = false; continue; }
    const winnerFile = graded[q.winnerIdx].f;
    const winner = resolve(rdir, winnerFile);
    const header = `// @rederive/${m.name.split('/').pop()} — verified-recompose of ${u.name} (${m.provenance.source}). ZERO-DEP.\n` +
      `// Rebuilt locally by 'rdv resynth': reconstructed from sir/ + oracles/ with the original deleted;\n` +
      `// quorum ${q.fullCount}/${graded.length}, ${held.length}/${held.length} held-out. Trust your own build, not the publisher's.\n`;
    writeFileSync(resolve(dir, u.src), header + readFileSync(winner, 'utf-8').replace(/^\s+/, ''));
    u.srcSha256 = sha256(resolve(dir, u.src));
    u.verified = { ...(u.verified || {}), mode: oracle.mode ?? 'vectors', frozen: (oracle.vectors || []).length, heldout: held.length, quorum: `${q.fullCount}/${graded.length}` };
    saveManifest(dir, m);
    console.log(C.g(`     QUORUM ${q.fullCount}/${graded.length} → applied ${winnerFile} to ${u.src}; manifest srcSha256 updated to ${u.srcSha256.slice(0, 12)}`));
  }
  console.log(C.dim(`\n  verifying the applied build...`));
  const code = await cmdCheck(dir);
  return ok && code === 0 ? 0 : 1;
}

function cmdVis(dir: string) {
  const m = loadManifest(dir);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const units = m.units.map((u: any) => ({ ...u, sirText: (() => { try { return readFileSync(resolve(dir, u.sir), 'utf-8'); } catch { return ''; } })() }));
  const out = renderVis(m, units, esc);
  writeFileSync(resolve(dir, 'vis.html'), out);
  console.log(`${C.g('wrote')} ${resolve(dir, 'vis.html')}  (${out.length} bytes)`);
  return 0;
}

function renderVis(m: any, units: any[], esc: (s: string) => string) {
  const shown = (x: any): string | null => (x === undefined || x === null ? null : String(x));
  const unitCards = units.map((u) => visUnitCard({ name: u.name, sig: u.sig, kind: String(u.kind),
    verified: u.verified ? { badge: String(u.verified.quorum), frozen: shown(u.verified.frozen), heldout: shown(u.verified.heldout), quorum: shown(u.verified.quorum) } : null,
    limitations: u.knownLimitations || [], sirText: u.sirText, srcSha: u.srcSha256 || '', oracleSha: u.oracleSha256 || '', specSha: u.specSha256 || '' })).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.name)} — SIR package</title><style>
:root{--bg:#f6f3ec;--paper:#fffdf8;--ink:#1b1a17;--muted:#6f6a60;--line:#e6ded0;--clay:#c8553d;--teal:#2f6f63;--teal-soft:#dcebe6;--clay-soft:#f0d9d1}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-sans-serif,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:880px;margin:0 auto;padding:0 24px 64px}h1,h2{font-family:Georgia,ui-serif,serif;letter-spacing:-.01em}
header{padding:56px 0 22px;border-bottom:1px solid var(--line);background:radial-gradient(900px 240px at 15% -40%,var(--clay-soft),transparent 60%)}
h1{font-size:34px;margin:0 0 6px}.tag{display:inline-block;font:600 12px ui-sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--clay);background:var(--clay-soft);padding:6px 10px;border-radius:999px;margin-bottom:16px}
.lede{color:var(--muted);max-width:42em}code{font-family:ui-monospace,Menlo,monospace;font-size:.88em}
.prov{margin-top:18px;font-size:14px;color:var(--muted)}.prov b{color:var(--ink)}
h2{font-size:22px;margin:34px 0 6px}.kicker{font:600 12px ui-sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--teal);margin:0}
.unit{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-top:14px;box-shadow:0 8px 24px rgba(40,30,15,.05)}
.uhead{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.uname{font-size:17px;font-weight:700}.sig{color:var(--muted);font-family:ui-monospace,monospace;font-size:13px}
.kind{margin-left:auto;font:600 11px ui-monospace;color:var(--muted)}.badge{font:700 11px ui-sans-serif;padding:5px 9px;border-radius:999px}
.badge.ok{background:var(--teal-soft);color:var(--teal)}.badge.no{background:#f1e3df;color:var(--clay)}
.meta{margin-top:8px;font-size:13.5px;color:var(--muted)}.limit{margin-top:8px;font-size:13px;color:var(--clay);background:#fbeee9;border-radius:8px;padding:7px 10px}
pre.sir{margin:10px 0 6px;background:#fbf8f1;border:1px dashed var(--line);border-left:3px solid var(--teal);border-radius:0 8px 8px 0;padding:11px 13px;font-size:12.5px;overflow:auto;white-space:pre-wrap}
.hashes{font-size:11.5px;color:var(--muted)}.trust{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-top:14px}
.trust b{color:var(--teal)}.cmd{font-family:ui-monospace,monospace;background:#1b1a17;color:#f6f3ec;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px;white-space:pre-wrap}
footer{margin-top:30px;color:var(--muted);font-size:12.5px}
</style></head><body>
<header><div class="wrap"><span class="tag">SIR package · trust-nothing</span>
<h1>${esc(m.name)} <code style="font-size:18px;color:var(--muted)">@${esc(m.version)}</code></h1>
<p class="lede">A verified-recompose of <b>${esc(m.provenance.source)}</b>. This package ships its <b>contract</b> — a SIR spec + a held-out oracle — not bytes you have to trust. Verify the shipped code against the contract, or rebuild it locally from the spec.</p>
<div class="prov">provenance: <b>${esc(m.provenance.source)}</b> · ${esc(m.provenance.sourceRepo || '')} · ${m.zeroDep ? '<b>zero dependency</b> · ' : ''}source sha256 <code>${(m.provenance.sourceSha256 || '').slice(0, 16)}…</code><br>${esc(m.provenance.note || '')}</div>
</div></header>
<div class="wrap">
<section><p class="kicker">What's in here</p><h2>${units.length} verified unit${units.length === 1 ? '' : 's'}</h2>
<p class="lede">Each is a quorum-verified, behavior-locked reconstruction with the original deleted — proven on a held-out set the implementation never saw.</p>
${unitCards}</section>
<section><p class="kicker">How to trust this</p><h2>Check it, or rebuild it</h2>
<div class="trust"><b>Verify the shipped code</b> against its contract — deterministic, no tokens. Fails loudly if the bytes don't match the held-out oracle or the recorded hashes.
<div class="cmd">rdv check .</div></div>
<div class="trust"><b>Rebuild it yourself</b> from the spec — torch some tokens, regenerate <code>src/</code> from <code>sir/</code> + <code>oracles/</code> via N isolated quorum workers. Trust your own build, not the publisher's.
<div class="cmd">rdv resynth .          # prepare worker prompts\nrdv resynth . --apply  # grade, pick quorum, update src/ + manifest</div></div>
</section>
<footer>Generated by <code>rdv vis</code> from <code>sir.manifest.json</code> + <code>sir/</code> + <code>oracles/</code>. The oracle is the source of truth; the source text is fungible.</footer>
</div></body></html>`;
}

// ── rdv audit — declared vs delivered: the REAL dependency surface of a project ─────────────────────────
// You reviewed the dependency choices in package.json; npm resolved an entire tree on your behalf, every node
// of it installable code, some of it with install-time execution rights. This command makes that visible:
//   declared (what you chose) vs delivered (what's actually on the rails), the runtime/dev split, how many
//   packages can run code at install (the worm vector), and how many ship a verifiable contract.
// Lockfile-first (package-lock v2/v3 carries exact dev + hasInstallScript flags); node_modules walk fallback.
function cmdAudit(dir: string, asJson: boolean): number {
  // gather: what is in the folder (a package.json, the packages its lockfile lists, a node_modules)
  const pjPath = resolve(dir, 'package.json');
  const hasPackageJson = existsSync(pjPath);
  const pj = hasPackageJson ? JSON.parse(readFileSync(pjPath, 'utf-8')) : {};
  const declared = { deps: Object.keys(pj.dependencies || {}).length, dev: Object.keys(pj.devDependencies || {}).length };
  type Entry = { name: string; dev: boolean; hook: boolean; diskPath: string };
  const lockPath = resolve(dir, 'package-lock.json');
  const lock = hasPackageJson && existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf-8')) : { packages: null };
  const listed: Entry[] = (Object.entries(lock.packages || {}) as [string, any][]).filter(([k]) => k.lastIndexOf('node_modules/') !== -1)
    .map(([k, v]) => ({ name: k.slice(k.lastIndexOf('node_modules/') + 'node_modules/'.length), dev: !!v.dev, hook: !!v.hasInstallScript, diskPath: resolve(dir, k) }));
  const nm = resolve(dir, 'node_modules');
  // plan: a refusal, or the steps to run in order (depAuditPlan, a held word)
  const plan = depAuditPlan({ dir, hasPackageJson, lockEntries: listed.length, hasNodeModules: existsSync(nm), asJson });
  if (plan.refusal !== null) { console.log(C.r(plan.refusal)); return 1; }
  const source = plan.source;
  let entries: Entry[] = [];
  let verified = 0;
  const tallied = () => ({ ...auditTally(entries.map((e) => ({ name: e.name, dev: e.dev, hook: e.hook }))), splitKnown: source.startsWith('package-lock') });
  const STEPS: Record<string, () => void> = {
    useLock: () => { entries = listed; },
    walk: () => {
      for (const d of readdirSync(nm).filter((x) => !x.startsWith('.'))) {
        if (d.startsWith('@')) { for (const sub of readdirSync(resolve(nm, d))) entries.push({ name: `${d}/${sub}`, dev: false, hook: false, diskPath: resolve(nm, d, sub) }); }
        else entries.push({ name: d, dev: false, hook: false, diskPath: resolve(nm, d) });
      }
    },
    // augment from disk where installed: real scripts (the lockfile flag can lag) + verified-contract detection
    inspect: () => {
      const hookKinds = ['preinstall', 'install', 'postinstall'];
      for (const e of entries) {
        try {
          if (existsSync(resolve(e.diskPath, 'package.json'))) {
            const epj = JSON.parse(readFileSync(resolve(e.diskPath, 'package.json'), 'utf-8'));
            if (hookKinds.some((h) => epj.scripts && epj.scripts[h])) e.hook = true;
          }
          if (e.name.startsWith('@rederive/') || existsSync(resolve(e.diskPath, 'sir.manifest.json'))) verified++;
        } catch { /* unreadable package — count it, can't inspect it */ }
      }
    },
    json: () => {
      const { delivered, devOnly, runtime, hooks, hookPackages, splitKnown } = tallied();
      console.log(JSON.stringify({ name: pj.name, version: pj.version, declared, delivered, runtime: splitKnown ? runtime : null, devOnly: splitKnown ? devOnly : null, installHooks: hooks, hookPackages, verified, source }, null, 2));
    },
    report: () => {
      const { delivered, devOnly, runtime, hooks, shown, splitKnown } = tallied();
      for (const line of auditLines({ name: String(pj.name), version: String(pj.version), source, deps: declared.deps, dev: declared.dev, delivered, runtime, devOnly, hooks, shown, verified, splitKnown })) console.log(paint(line));
    },
  };
  for (const step of plan.steps) STEPS[step]();
  return 0;
}

// ============================================================================
// guard — dependency-add gate: `rdv guard <base-lock> <head-lock>`
//
// Diffs the deps ADDED/BUMPED between two lockfiles (npm package-lock.json or
// pnpm-lock.yaml) and returns GREEN / YELLOW / RED for a PR gate (GitHub + ADO).
//
// CORE signals are ZERO-NETWORK — they work behind a private registry, which is
// where the target repos live: install hooks (npm lockfile flag / pnpm
// onlyBuiltDependencies grant), @rederive/* catalog membership, direct-vs-transitive.
// GitHub/npm metadata (contributor bus-factor, publish age) are best-effort GARNISH
// that degrade to "unknown" and NEVER block.
//
//   RED    = block. A hook on a NON-established package (worm/typosquat vector).
//   YELLOW = surface. A new direct dep we can't vouch for; a brand-new package.
//   GREEN  = pass. rederive-verified, or a clean add.
//
// Direct-vs-transitive: only NAG at the direct dep the developer chose; roll
// transitives up as a count — EXCEPT a transitive tripping a hard signal (hook)
// is escalated individually. Catches the worm-in-transitives without a wall of text.
// ============================================================================

type GLevel = 'green' | 'yellow' | 'red';
interface GDep { name: string; version: string; direct: boolean; hasInstallScript: boolean; from?: string }
interface GGarnish { known: boolean; created: Date | null; contributors: number | null }
interface GEval { level: GLevel; flags: string[] }

// Native-binary / known-good packages whose install hook is a COMPILE STEP, not a worm.
// Offline escape hatch: teams extend this via .dep-guard.json for their private hook-deps.
const GUARD_ALLOWLIST = new Set(['esbuild', 'fsevents', 'sharp', 'node-sass', 'node-gyp', '@swc/core',
  'better-sqlite3', 'canvas', 'bufferutil', 'utf-8-validate', 'deasync', 'ssh2', 'cpu-features',
  '@parcel/watcher', 'lightningcss', '@tailwindcss/oxide', 'playwright', 'puppeteer', 'electron', 'cypress']);
const GUARD_CONTRIB_MIN = 5; // GitHub contributors above which real eyes are on the code (bus factor, not popularity)

const guardByName = (deps: GDep[]): Map<string, GDep> => new Map(deps.map((d) => [d.name, d]));

function guardParseNpm(path: string): Map<string, GDep> {
  const lock = JSON.parse(readFileSync(path, 'utf8'));
  const pkgs = lock.packages || {};
  const root = pkgs[''] || {};
  const direct = [...Object.keys(root.dependencies || {}), ...Object.keys(root.devDependencies || {}), ...Object.keys(root.optionalDependencies || {})];
  return guardByName(npmLockDeps(Object.entries<any>(pkgs).map(([key, v]) => ({ key, version: v.version || '', hook: !!v.hasInstallScript })), direct));
}

function guardParsePnpm(path: string): Map<string, GDep> {
  let onlyBuilt: string[] = [];
  const pkgPath = join(dirname(path), 'package.json'); // pnpm hook signal = onlyBuiltDependencies grant
  if (existsSync(pkgPath)) { try { onlyBuilt = [...(JSON.parse(readFileSync(pkgPath, 'utf8')).pnpm?.onlyBuiltDependencies || [])]; } catch { /* ignore */ } }
  return guardByName(pnpmLockDeps(readFileSync(path, 'utf8'), onlyBuilt));
}

const guardLoad = (path: string): Map<string, GDep> => (path.endsWith('pnpm-lock.yaml') ? guardParsePnpm : guardParseNpm)(path);

function guardDiff(base: Map<string, GDep>, head: Map<string, GDep>): { added: GDep[]; bumped: GDep[] } {
  return lockDiff([...base.values()], [...head.values()]);
}

async function guardFetchJson(url: string, ms = 1500): Promise<any> {
  try { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); const r = await fetch(url, { signal: c.signal }); clearTimeout(t); return r.ok ? await r.json() : null; } catch { return null; }
}

async function guardContributors(owner: string, repo: string): Promise<number | null> {
  const headers: Record<string, string> = { 'user-agent': 'rdv-guard', accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 2000);
    const r = await fetch(`https://api.github.com/repos/${owner}/${repo}/contributors?per_page=1&anon=true`, { headers, signal: c.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const link = r.headers.get('link');
    const last = contributorsFromLink(link ?? null);
    if (last !== null) return last;
    const arr = await r.json();
    return Array.isArray(arr) ? arr.length : null;
  } catch { return null; }
}

async function guardGarnish(name: string): Promise<GGarnish> {
  const pack = await guardFetchJson(`https://registry.npmjs.org/${encodeURIComponent(name).replace('%40', '@')}`);
  const created = pack?.time?.created ? new Date(pack.time.created) : null;
  const url: string | undefined = typeof pack?.repository === 'string' ? pack.repository : pack?.repository?.url;
  const repo = repoOf(url ?? null);
  const contributors = repo ? await guardContributors(repo.owner, repo.repo) : null;
  return { known: !!pack, created, contributors };
}

function guardEval(dep: GDep, kind: 'added' | 'bumped', g: GGarnish | null): GEval {
  // the word reads no clock: the registry's publish date is turned into an age here
  const garnish = g ? { known: g.known, ageDays: g.created ? (Date.now() - g.created.getTime()) / 86400000 : null } : null;
  return guardVerdict({ name: dep.name, hook: dep.hasInstallScript, direct: dep.direct, added: kind === 'added', allowlisted: GUARD_ALLOWLIST.has(dep.name),
    contributors: g ? g.contributors : null, min: GUARD_CONTRIB_MIN }, garnish);
}

async function cmdGuard(basePath: string, headPath: string, reporter: string): Promise<number> {
  const { added, bumped } = guardDiff(guardLoad(basePath), guardLoad(headPath));
  const results: (GDep & GEval & { kind: string })[] = [];
  for (const d of added) { const g = (d.direct || d.hasInstallScript) ? await guardGarnish(d.name) : null; results.push({ ...d, kind: 'added', ...guardEval(d, 'added', g) }); }
  for (const d of bumped) { const g = d.hasInstallScript ? await guardGarnish(d.name) : null; results.push({ ...d, kind: 'bumped', ...guardEval(d, 'bumped', g) }); }
  const overall: GLevel = guardOverall(results.map((r) => r.level));

  const issues = () => { for (const r of results.filter((x) => x.direct || x.level === 'red')) { const line = guardIssueLine(reporter, r.level, r.name, r.version, r.flags); if (line !== null) console.log(line); } };
  // how the verdict is reported: one way per reporter, a person's report for any other name
  const REPORT: Record<string, () => void> = {
    json: () => console.log(JSON.stringify({ overall, counts: { added: added.length, bumped: bumped.length }, results }, null, 2)),
    github: issues,
    ado: issues,
    human: () => { for (const line of guardHumanLines({ overall, added: added.length, bumped: bumped.length,
      results: results.map((r) => ({ name: r.name, version: r.version, from: r.from ?? null, direct: r.direct, level: r.level, flags: r.flags })) })) console.log(paint(line)); },
  };
  (Object.hasOwn(REPORT, reporter) ? REPORT[reporter] : REPORT.human)();
  return overall === 'red' ? 1 : 0;
}

// `rdv init [dir] [flags]` — its own usage block AND its own flag whitelist. A second
// consumer ran `init --help` expecting help and instead got the generic frame silently
// written into their repo, because nothing here ever checked what flags init actually
// understood. --help/-h and any unrecognized flag must be caught BEFORE cmdInit runs.
const INIT_USAGE = [
  'usage: rdv init [dir] [--lang L --type T] [--profiles-dir P] [--marketplace S]',
  '                [--yes] [--dry-run] [--adopt] [--force-adopt] [--prune-agents]',
  '                [--refresh PATH ...] [--force]',
  '                install the rederive frame into a project (CLAUDE.md/AGENTS.md section,',
  '                contract guard + verify hooks, agent roster, pre-commit + CI seal); with',
  '                --lang/--type, also scaffolds that profile (using the PROFILE\'s own hook',
  '                scripts/workflow/pre-commit body when it ships them, the generic frame\'s',
  '                otherwise), wires the plugin marketplace, writes rederive.lock, runs doctor',
  '                bare init (no --lang/--type) PLANS by default: it prints what it would do',
  '                and writes nothing unless run at a TTY (prompts y/N) or given --yes',
  '                --dry-run: print the plan for either form and exit 0, writing nothing',
  '                --adopt: replace an unmanaged CLAUDE.md/AGENTS.md duplicate of the section',
  '                with the managed one; NEVER drops content — any line with no counterpart',
  '                in the managed section is kept verbatim in a "## Project rules" section',
  '                --force-adopt: like --adopt but DROPS what --adopt would have kept (prints',
  '                what it drops) — the explicit opt-in to losing project-specific content',
  '                --prune-agents: delete .claude/agents/sir-*.md (files/symlinks only) —',
  '                stale project copies the plugin roster (--lang/--type) supersedes',
  '                --refresh PATH: force-sync a profile-shipped file or directory (repeatable;',
  '                a directory expands to every file under it) that init\'s normal write-only-',
  '                if-absent rule would otherwise never re-touch. Refused if the repo\'s copy',
  '                has diverged from what rederive.lock recorded at the last init (local',
  '                edits) — pass --force to overwrite it anyway (prints what it overwrites)',
].join('\n');
// `rdv --help` — every command, one block each (the header comment at the top of this file is the long form)
const USAGE = [
  'rdv — the trust-nothing package manager (rederive). A package ships its CONTRACT (SIR spec + held-out oracle), not trusted bytes.',
  '',
  'usage: rdv <command> [args]',
  '',
  ...INIT_USAGE.split('\n').map((l, i) => i ? l : '  ' + l.replace(/^usage: /, '')),
  '  rdv doctor [dir] [--brief] [--strict] [--profiles-dir P]',
  '                compare the live judge (plugin/sir-factory/rdv/toolchain) to rederive.lock; --brief prints one',
  '                line (for a SessionStart hook), --strict exits 1 on DRIFT/MISSING (for CI)',
  '  rdv claude [claude-args…] [--init] [--allow-api-key]',
  '                report whether the optional sir-factory is found, init the repo if it is not (--init),',
  '                then exec the real `claude` with your args; refuses while ANTHROPIC_API_KEY is set unless',
  '                --allow-api-key',
  SETUP_USAGE,
  ...LOCK_USAGE,
  '  rdv check <pkgdir>',
  '                verify src/ against the held-out oracle + content hashes (deterministic, no tokens); a v0.5',
  '                bundle is also held to the strict v0.5 SIR lint; js/ts/rust variants each graded by their driver',
  '  rdv check <pkgdir> --lang js[,ts,rust]',
  '                a PARTIAL check: grade only the named languages, report every other lang: variant NOT CHECKED',
  '                (exit 0 only if every named language verifies). Without --lang, a missing toolchain halts',
  '  rdv vis <pkgdir>',
  '                (re)generate vis.html from the SIR + manifest (no tokens)',
  '  rdv review --base <ref> [--head <ref>] [--format markdown|summary|github|json] [--fail-on stop|never]',
  '                review the SIR contract changes between two git refs in plain English; exit 1 on a Stop',
  '  rdv lsp [--stdio]',
  '                a language server for .sir files, for any LSP editor: rdv\'s own checks as you type, hover, outline',
  '  rdv audit [dir] [--json]',
  '                declared vs delivered: the real dependency surface of a project (package-lock or node_modules),',
  '                install hooks included',
  '  rdv resynth <pkgdir> [--unit U] [--n 3]',
  '                PREPARE a local rebuild: write ready-to-spawn worker prompts + a plan (.resynth/plan.json)',
  '  rdv resynth <pkgdir> --apply [--unit U]',
  '                APPLY the workers\' output: grade vs held-out, pick a quorum emission, update src/ + manifest,',
  '                re-verify (v0.1-v0.4 bundles; v0.5 language variants halt — re-derive those with sir-factory)',
  '  rdv guard <base-lock> <head-lock> [--reporter human|github|ado|json]',
  '                gate a PR\'s dependency ADDS (npm/pnpm) → green/yellow/red; RED = install hook on a',
  '                non-established dep',
  '  rdv --version | --help',
].join('\n');
// `rdv --help`: the front page. The handful of things a person does, in plain words; everything else is `rdv help --all`.
const FRONT = [
  'rdv: keep what works working, and know what your code is held to.',
  '',
  '  rdv                          where this project stands: what is locked, and whether it still matches',
  '  rdv setup                    once per machine; after it, open Claude Code in any project and just build',
  '  rdv lock <file> <function> --inputs <inputs.json>',
  '                               hold a working function to what it does now',
  '  rdv relock <name>            show a change to a locked function; --accept records it',
  '  rdv build <name> --rules <rules.txt> --into <file>',
  '                               a new function from written rules, checked against answers it never saw',
  '  rdv accept <name> --by <who> declare a built function working as expected (a person\'s call); locks its rules',
  '  rdv show [name]              every word the project has, or one function in full',
  '  rdv check <package>          verify a rederive package against its held-back tests',
  '  rdv audit [dir]              what your dependencies really install',
  '',
  '  rdv help --all               every command and option',
].join('\n');
const INIT_VALUE_FLAGS = new Set(['--lang', '--type', '--profiles-dir', '--marketplace', '--refresh']);
const INIT_FLAGS = new Set([...INIT_VALUE_FLAGS, '--yes', '--dry-run', '--adopt', '--force-adopt', '--prune-agents', '--force', '--help', '-h']);
async function main() {
  const [cmd, dirArg] = process.argv.slice(2);
  // ANY token starting with '-' is a flag, single- or double-dash — never the target dir
  // ('-h' used to resolve to a literal directory named "-h").
  const dir = resolve(targetDir(dirArg ?? null));
  const has = (f: string) => process.argv.includes(f);
  const arg = (name: string, d: string): string => flagValue(process.argv, name, d) ?? (undefined as any);
  const argOpt = (name: string): string | undefined => flagValue(process.argv, name, null) ?? undefined;
  // repeatable value flags (--refresh PATH --refresh PATH …) — argOpt only ever finds the FIRST
  const argAll = (name: string): string[] => flagValues(process.argv, name);
  const unit = has('--unit') ? arg('--unit', '') : null;
  // Everything the plan needs is read off the command line once; mainPlan (a held word) names the command, says how it ends at
  // once when its arguments are at fault or ask for help, and otherwise names the one step to run from the table below.
  // `rdv audit` is two commands with one name. With nothing after it, or a folder, it is the one the site has always shown:
  // what a project's dependencies really install. With the name of a held word it is the audit of that word (cli/locks).
  // (Found checking the live site's commands against the 0.7 build: the homepage's own `npx -p rederive rdv audit` printed a usage line.)
  const auditArg = process.argv[3]; const depAudit = cmd === 'audit' && (!auditArg || auditArg.startsWith('--') || (() => { try { return statSync(auditArg).isDirectory(); } catch { return false; } })());
  const plan = mainPlan({ cmd: cmd ?? null, ready: lockReady(), lockCommands: depAudit ? LOCK_COMMANDS.filter((c: string) => c !== 'audit') : LOCK_COMMANDS,
    initArgv: process.argv.slice(3), initFlags: [...INIT_FLAGS], initValueFlags: [...INIT_VALUE_FLAGS],
    langGiven: has('--lang'), langValue: argOpt('--lang') ?? null,
    base: argOpt('--base') ?? null, format: arg('--format', 'markdown') ?? '', failOn: arg('--fail-on', 'stop') ?? '',
    guardBase: dirArg ?? null, guardHead: process.argv[4] ?? null, apply: has('--apply'), all: has('--all') });
  const PAGES: Record<string, string> = { initUsage: INIT_USAGE, usage: USAGE, front: FRONT };
  // a step that answers a number ends rdv with it as the exit code; one that answers nothing leaves rdv running (the lock commands, the language server)
  const STEPS: Record<string, () => Promise<number | void> | number | void> = {
    version: () => { const { version, commit } = rdvInfo(); console.log(commit ? `rdv ${version} (${commit})` : `rdv ${version}`); return 0; },
    status: () => runLock('status'),   // bare `rdv`: where this project stands (older Node: the help page, as before)
    setup: () => cmdSetup(process.argv.slice(3)),   // once per machine; then just open Claude Code and build
    lock: () => runLock(cmd),   // lock what works: the plain-words front door (cli/locks)
    init: () => cmdInit(dir, {
      lang: argOpt('--lang'), type: argOpt('--type'), profilesDir: argOpt('--profiles-dir'),
      marketplace: argOpt('--marketplace'), yes: has('--yes'), dryRun: has('--dry-run'),
      adopt: has('--adopt'), forceAdopt: has('--force-adopt'), pruneAgents: has('--prune-agents'),
      refresh: argAll('--refresh'), force: has('--force'),
    }),
    doctor: () => cmdDoctor(dir, { brief: has('--brief'), strict: has('--strict'), profilesDir: argOpt('--profiles-dir') }),
    claude: () => cmdClaude(process.cwd(), process.argv.slice(3), process.env),
    check: () => { const only = checkLangs(has('--lang'), argOpt('--lang') ?? null).only; return cmdCheck(dir, only ? new Set(only) : null); },
    review: () => {   // the PR review of SIR contract changes, for any CI (the GitHub Action is rederive/sir-review)
      const base = argOpt('--base'), head = arg('--head', 'HEAD'), format = arg('--format', 'markdown'), failOn = arg('--fail-on', 'stop');
      const r = reviewPr({ base, head });
      // one way of writing the review per format; reviewFault has already refused any other name
      const WRITTEN: Record<string, () => string> = { json: () => JSON.stringify({ stops: r.stops, units: r.units, findings: r.findings }, null, 2), github: () => reviewAnnotations(r.findings), summary: () => reviewSummary(r), markdown: () => r.body };
      console.log(WRITTEN[format]());
      return r.stops && failOn === 'stop' ? 1 : 0;
    },
    lsp: () => { serveLsp(process.stdin, process.stdout, { version: rdvInfo().version }); },   // stdio; `--stdio` (what most clients pass) is the only transport
    vis: () => cmdVis(dir),
    audit: () => cmdAudit(dir, has('--json')),
    resynthApply: () => cmdResynthApply(dir, unit),
    resynthPrepare: () => cmdResynthPrepare(dir, unit, parseInt(arg('--n', '3'), 10)),
    guard: () => cmdGuard(dirArg, process.argv[4], arg('--reporter', 'human')),
  };
  try {
    // --help/-h/help is a request, not an error: exit 0 (scripts and shells expect it); no/unknown command is a usage error: exit 2
    if (plan.ending) {
      for (const l of plan.ending.lines) (l.to === 'err' ? console.error : console.log)(l.kind === 'text' ? l.text : PAGES[l.kind]);
      process.exit(plan.ending.code);
    }
    const code = await STEPS[plan.step]();
    if (typeof code === 'number') process.exit(code);
  } catch (e: any) { if (e?.userFacing) { console.error(`rdv: ${e.message}`); process.exit(1); } console.error('rdv error:', e?.stack ?? e?.message ?? e); process.exit(1); }
}
main();
