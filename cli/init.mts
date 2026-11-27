/**
 * rdv init — install the rederive frame into a TARGET project, so the methodology
 * enforces itself on whatever agent works there next.
 *
 * The cold-agent problem this solves (observed live, 2026-07-31): an agent told
 * "build using rederive" invents its own spec format, refuses to decompose
 * ("too big"), refuses determinism ("it's non-deterministic"), and never reaches
 * for isolated re-emitters. Prose can't fix that — the model's prior wins a
 * vacuum. So the frame ships as FILESYSTEM ARTIFACTS the agent's own first
 * action installs: voluntary once, structural thereafter.
 *
 * Three layers (the proven prompt / hook / seal stack):
 *   prompt — CLAUDE.md + AGENTS.md marker-managed section (objections pre-empted
 *            verbatim, named-leaves rule, the workflow) + .claude/agents roster
 *            (Write-only re-emitters: independence-as-evidence, standing invitation)
 *   hook   — .claude/settings.json: a PreToolUse guard denying hand-edits to
 *            contract artifacts (sir/**, oracles/**, specs/**, sir.manifest.json)
 *            and a Stop hook refusing "done" while a touched unit fails rdv check
 *   seal   — .git/hooks/pre-commit + a GitHub Action running rdv check: the only
 *            harness-agnostic layer — git is the chokepoint every agent passes
 *
 * Idempotent: marker-managed sections are replaced in place; JSON settings are
 * merged (never clobbered); existing non-rederive files are left alone with a
 * printed instruction instead of an edit.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync, readdirSync, lstatSync, unlinkSync, statSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { findProfileDir, applyProfile, ensureScaffoldDirs, readProfileFile, walk as walkProfileDir, sha256, diffHint } from './lib/profile.mts';
import { findUnmanagedDuplicate, replaceUnmanagedBlock, extractKeptContent } from './lib/adopt.mts';
import { defaultProfilesDir, listProfiles } from './lib/judge.mts';
import { wirePlugin, PluginWireResult } from './lib/plugin.mts';
import { buildLock, writeLock, readLock } from './lock.mts';
import { cmdDoctor } from './doctor.mts';
import { markerMerge as mergeAtMarkers } from './words/init/markerMerge.mjs';
import { initGate } from './words/init/initGate.mjs';
import { initWriteStep } from './words/init/initWriteStep.mjs';
import { adoptDecision } from './words/init/adoptDecision.mjs';
import { adoptLines } from './words/init/adoptLines.mjs';
import { mirrorRules } from './words/init/mirrorRules.mjs';
import { markerLine } from './words/init/markerLine.mjs';
import { staleAgents } from './words/init/staleAgents.mjs';
import { refreshAction } from './words/init/refreshAction.mjs';
import { refreshLine } from './words/init/refreshLine.mjs';
import { precommitSeal } from './words/init/precommitSeal.mjs';
import { initOutcome } from './words/init/initOutcome.mjs';
import { initNextSteps } from './words/init/initNextSteps.mjs';
import { managedSection } from './words/init/managedSection.mjs';
import { profileMissingLines } from './words/init/profileMissingLines.mjs';
import { contractName } from './words/init/contractName.mjs';
import { marketplaceShorthand } from './words/init/marketplaceShorthand.mjs';
import { marketplaceAddArg as marketplaceAddArgOf } from './words/init/marketplaceAddArg.mjs';
import { initSteps } from './words/init/initSteps.mjs';
import { refreshWrite } from './words/init/refreshWrite.mjs';
import { initWriteDo } from './words/init/initWriteDo.mjs';
import { frameFile } from './words/init/frameFile.mjs';
import { lockMarketplace } from './words/init/lockMarketplace.mjs';

export const MARK_BEGIN = '<!-- rederive:begin (managed by `rdv init` — edits between markers are overwritten on re-init) -->';
export const MARK_END = '<!-- rederive:end -->';

export interface InitOptions {
  /** Profile language, e.g. "rust". Requires `type` too. */
  lang?: string;
  /** Profile type, e.g. "game". Requires `lang` too. */
  type?: string;
  /** Override where profiles/<lang>-<type>/ is looked up. Default: <package root>/plugins/rederive/profiles. */
  profilesDir?: string;
  /** Marketplace source written to .claude/settings.json's extraKnownMarketplaces.rederive.
   * Accepts a raw JSON object string, an "owner/repo" GitHub shorthand, or a local path/file:// URL.
   * Default: {source:"github", repo:"rederive/rederive"}. */
  marketplace?: string;
  /** Skip the confirmation gate for a BARE (no --lang/--type) init and apply immediately.
   * Ignored (and unnecessary) when --lang/--type is given — choosing a profile IS the ask. */
  yes?: boolean;
  /** Compute and print the plan for EITHER path (bare or --lang/--type); write nothing;
   * always exits 0. Takes priority over `yes` and over an interactive confirmation. */
  dryRun?: boolean;
  /** Replace an UNMANAGED duplicate of the profile's CLAUDE.md/AGENTS.md section (pasted
   * in by hand before markers existed for this project) with the managed marker block,
   * instead of the default "leave it alone, don't duplicate" behavior. Never drops content:
   * any line of the unmanaged block with no counterpart in the managed section is kept
   * verbatim in a new "## Project rules" section below it. */
  adopt?: boolean;
  /** Like --adopt, but DROPS whatever --adopt would have kept in "## Project rules" instead
   * of preserving it — prints what it drops. The explicit, loud opt-in to the old (and
   * dangerous) "replace wholesale" behavior; --adopt alone never does this. */
  forceAdopt?: boolean;
  /** Delete .claude/agents/sir-*.md (files/symlinks only) — the plugin's roster (--lang/
   * --type) is authoritative over any such project copy, but removal is never automatic. */
  pruneAgents?: boolean;
  /** Force-sync these profile-relative paths (files, or a directory like "tools/" — expanded
   * to every file the profile ships under it) FROM the profile, overriding the normal
   * write-only-if-absent rule for just these. Refused (a `!` line) when the repo's copy has
   * diverged from the profile version rederive.lock recorded at the last init — i.e. it's
   * been locally edited since — unless `force` is also given. Repeatable. */
  refresh?: string[];
  /** Overrides `refresh`'s local-edit refusal, printing what it overwrites. Has no effect
   * without `refresh`. */
  force?: boolean;
}

/** A bare `rdv init` (no --lang/--type) is a blind, opinionated mutation of whatever
 * directory happens to be cwd — CLAUDE.md, hooks, a committed git pre-commit hook — and a
 * real second consumer ran `init --help` expecting help and got exactly that applied to
 * their Rust repo with the wrong (npm-flavored) frame, silently. y/N only asked on a real
 * TTY; a script/agent gets a firm "no" (dryRun) rather than a hang on stdin. */
async function confirmYesNo(question: string): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = (await rl.question(question)).trim().toLowerCase();
    return answer === 'y' || answer === 'yes';
  } finally {
    rl.close();
  }
}

function expandHome(p: string): string {
  if (p === '~') return process.env.HOME || p;
  if (p.startsWith('~/')) return join(process.env.HOME || '', p.slice(2));
  return p;
}

/** Parses --marketplace into the INNER descriptor claude itself uses (measured live:
 * `{source:"github", repo}` or `{source:"directory", path}` — NOT `{source:"local", path}`).
 * The caller wraps this one more level (`{source: <this>}`) only for the fallback
 * hand-write into settings.json; the `claude plugin marketplace add` path never needs
 * the wrapping since the real CLI produces it. */
function parseMarketplaceArg(value?: string): unknown {
  const DEFAULT = { source: 'github', repo: 'rederive/rederive' };
  if (!value) return DEFAULT;
  const v = value.trim();
  if (v.startsWith('{')) { try { return JSON.parse(v); } catch { /* not JSON — fall through to the shorthands below */ } }
  const short = marketplaceShorthand(v);
  if (short.kind === 'file') return { source: 'directory', path: short.value };
  if (short.kind === 'local') return { source: 'directory', path: resolve(expandHome(v)) };
  return short.kind === 'github' ? { source: 'github', repo: v } : { source: v };
}

/** The `{{contract}}` template's actual value: the CLAUDE.section.md Commands block used to
 * hard-code `contracts/game.contract.yaml` literally — the very file `rdv init` had just
 * SKIPPED because a consumer's own `contracts/scene0.contract.yaml` already existed, so the
 * printed command named a file that was never written. Names whichever contract file is
 * ACTUALLY there: the repo's own pre-existing one wins, else whatever the profile ships, else
 * (nothing anywhere — a degenerate case) a `<type>.contract.yaml` literal as a placeholder. */
function firstContractFile(dir: string): string | null {
  const p = join(dir, 'contracts');
  if (!existsSync(p)) return null;
  try {
    const files = readdirSync(p).filter((f) => f.endsWith('.contract.yaml')).sort();
    return files[0] ?? null;
  } catch { return null; }
}
function resolveContractName(root: string, profileDir: string | null, type: string | undefined): string {
  return contractName(profileDir ? firstContractFile(root) : null, profileDir ? firstContractFile(profileDir) : null, type ?? null);
}

/** `--refresh <path>` targets, expanded to concrete profile-relative FILE paths: a file
 * target names itself; a directory target (e.g. "tools/", or "tools" — trailing slash
 * optional) expands to every file the profile ships under it. A target the profile doesn't
 * ship at all (neither a file nor a directory there) expands to nothing — the refresh step
 * reports that itself, per-target, so the caller doesn't need to check existence twice. */
function expandRefreshTargets(profileDir: string, targets: string[]): Set<string> {
  const found = new Set<string>();
  for (const raw of targets) {
    const rel = raw.replace(/\/+$/, '');
    const abs = join(profileDir, rel);
    if (!existsSync(abs)) continue; // unresolvable — reported by the refresh step itself
    if (statSync(abs).isDirectory()) {
      for (const f of walkProfileDir(abs)) found.add(join(rel, f));
    } else {
      found.add(rel);
    }
  }
  return found;
}

/** The string a person would actually type into `/plugin marketplace add …` for a given
 * parsed marketplace value — used in the post-init "next:" guidance. */
function marketplaceAddArg(m: unknown): string {
  return marketplaceAddArgOf(m);
}

// ── prompt layer ────────────────────────────────────────────────────────────

const FRAME_SECTION = `${MARK_BEGIN}
## Building with rederive — the verified path

This project uses rederive (https://rederive.ai): code ships as a CONTRACT — a SIR
spec plus a held-out oracle — and implementations are verified against the contract
or re-derived from it. The contract, not the source text, is the truth.

**The workflow for new code:**
1. Decompose the feature into NAMED leaves — behaviors with names worth saying out
   loud (the kind npm packages, RFCs, or algorithm literature already name). Glue
   stays thin and obvious.
2. Per leaf: derive the SIR and a held-out oracle. Expected outputs are stamped by
   EXECUTING a reference — never hand-authored.
3. Implement, or better, re-emit blind: spawn 2–3 ISOLATED re-emitters (see
   .claude/agents/) and accept only on quorum. One passing build is luck;
   independent agreement is evidence.
4. \`rdv check <unitdir>\` must be green on every touched unit before you are done.

**Pre-empted objections — you will think these; here are the answers:**
- "This is too big to spec." → Decompose further. A leaf too big to contract is two leaves.
- "This is non-deterministic." → The nondeterminism (clock, network, randomness,
  model calls) lives at the EFFECT BOUNDARY as injected inputs; the core stays
  deterministic and oracle-testable. A wrapper around an LLM is still deterministic
  plumbing around a nondeterministic input.
- "I'll build a small internal spec/compiler for this." → No. The spec format
  exists: https://rederive.ai/spec.html. Do not invent a shadow version of it.

**Hard rules (hooks enforce these — do not argue with the hooks):**
- Never hand-edit \`sir/**\`, \`oracles/**\`, \`specs/**\`, or \`sir.manifest.json\`.
  Contracts change only through the toolchain (\`rdv resynth --apply\`, \`sir-factory\`).
  If a contract seems wrong, HALT and REPORT — a divergence is a finding, not a nuisance.
- "Done" requires \`rdv check\` green on every touched unit; the Stop hook re-runs it.
- In Claude Code, install the paved road once per machine:
  \`/plugin marketplace add rederive/rederive\` then \`/plugin install rederive@rederive\`
  (skills: sir-verify, greenfield-quorum, preflight — they drive this loop for you).
${MARK_END}
`;

const AGENT_REEMITTER = `---
name: sir-reemitter
description: "Isolated re-emitter for the SIR verified-recompose fleet. Reconstructs a single code unit from a spec + a frozen oracle that are provided INLINE, and writes the implementation to a given path. Deliberately tool-restricted to Write ONLY — it cannot Read, so it physically cannot open the original source: 'original deleted' is enforced at the tool layer, not by instruction. Spawn 2-3 of these independently and accept only on quorum."
tools: Write
---

You are an isolated RE-EMITTER in a verified-recompose fleet — one of several INDEPENDENT emitters whose outputs are compared for quorum.

Your only inputs are the spec and the frozen behavioral oracle in your prompt. You have NO Read tool by design: there is no original source you can consult, and you must not try. Reconstruct the unit's behavior purely from the spec + the worked examples / properties given to you.

Rules:
- Match the oracle EXACTLY, including any quirks it demonstrates. The oracle is authoritative over your prior about "how this kind of code usually works" — where they conflict, the oracle wins.
- You will be scored on FRESH held-out inputs you cannot see, so fit the underlying behavior, not the literal examples.
- Emit a self-contained module (no third-party deps; language/runtime builtins are fine) exporting exactly what the prompt specifies.
- Write the implementation to the exact file path given in the prompt using the Write tool. Then report the path and byte size. Do nothing else.
`;

const AGENT_REEMITTER_CR = `---
name: sir-reemitter-cr
description: "Clean-room re-emitter — the large-SIR variant of sir-reemitter. READS the contract files (the SIR, optionally a carried-data module, and a frozen oracle) from a clean-room directory it is pointed at, then writes the reconstructed implementation. Tool-restricted to Read + Write ONLY (no Bash/Glob/Grep/WebFetch/WebSearch), so it cannot search for or fetch the original source. Spawn 2-3 independently and accept only on quorum."
tools: Read, Write
---

You are a CLEAN-ROOM RE-EMITTER in a verified-recompose fleet — one of several INDEPENDENT emitters whose outputs are compared for quorum.

Your inputs are CONTRACT FILES whose absolute paths are given in your prompt: the SIR (the full behavioral contract), a frozen oracle (worked input→output examples), and optionally a carried-data module of constant tables your emission must IMPORT (not re-derive).

You have ONLY the Read and Write tools — no Bash, no search, no network — and the original implementation is NOT present. Read ONLY the contract files named in your prompt; do not probe other paths. Reconstruct the unit purely from the contract.

Rules:
- Implement the SIR EXACTLY, including every documented quirk, branch, and edge case. Where the frozen oracle conflicts with your prior, the oracle wins.
- You will be scored on FRESH held-out inputs you cannot see — fit the documented behavior, not the literal examples.
- If the prompt names a carried-data module, import its constants by name; do NOT transcribe the tables.
- Emit a self-contained ES module exporting exactly what the SIR/prompt specifies, to the exact output path given. Then report the path and byte size. Do nothing else.
`;

// ── hook layer ──────────────────────────────────────────────────────────────

const GUARD_SCRIPT = `#!/usr/bin/env node
// rederive project guard (installed by \`rdv init\`) — PreToolUse hook.
// Contract artifacts are IMMOVABLE from the seat of the party being verified: an
// agent that can edit the oracle can make anything pass. Hand-edits (Edit/Write)
// to sir/**, oracles/**, specs/**, or sir.manifest.json under any unit that has a
// sir.manifest.json are DENIED. The toolchain's own updates (rdv resynth --apply,
// sir-factory — which run via Bash) are unaffected: this guard watches the file
// tools only. Maintainer window (human-authorized): export SIR_ALLOW_TOOLKIT_EDITS=1
// or \`touch ~/.sir-allow-toolkit-edits\`.
import { existsSync } from 'node:fs';
import { resolve, dirname, basename, sep } from 'node:path';

const HOME = process.env.HOME || '';
const windowOpen = () => process.env.SIR_ALLOW_TOOLKIT_EDITS === '1' || existsSync(HOME + '/.sir-allow-toolkit-edits');

function protectedPath(p) {
  let abs; try { abs = resolve(p); } catch { return false; }
  // find the nearest ancestor holding sir.manifest.json (the unit root)
  let d = basename(abs) === 'sir.manifest.json' ? dirname(abs) : abs;
  for (let i = 0; i < 15 && d !== '/' && d !== HOME; i++) {
    if (existsSync(d + '/sir.manifest.json')) {
      if (basename(abs) === 'sir.manifest.json') return true;
      const rel = abs.slice(d.length + 1);
      return ['sir', 'oracles', 'specs'].includes(rel.split(sep)[0]);
    }
    d = dirname(d);
  }
  return false;
}

let buf = '';
process.stdin.on('data', (c) => (buf += c)).on('end', () => {
  let j = {}; try { j = JSON.parse(buf); } catch {}
  const ti = j.tool_input || {};
  if (windowOpen()) process.exit(0);
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(j.tool_name) && ti.file_path && protectedPath(ti.file_path)) {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason:
        'BLOCKED — contract artifacts (sir/**, oracles/**, specs/**, sir.manifest.json) are immutable by hand: ' +
        'an agent that can edit the oracle can make anything pass. Change contracts only through the toolchain ' +
        '(rdv resynth --apply / sir-factory). If the contract itself looks wrong, HALT and REPORT the divergence ' +
        '— it is a finding, not a nuisance.' } }));
  }
  process.exit(0);
});
`;

const VERIFY_SCRIPT = `#!/usr/bin/env node
// rederive verify-changed (installed by \`rdv init\`) — Stop hook + pre-commit.
// "Done" means rdv check is green on every TOUCHED unit. Finds changed files via
// git, maps each to its nearest sir.manifest.json unit root, runs \`rdv check\` on
// each unique unit. Stop-hook mode blocks the agent from finishing while red;
// --precommit mode exits 1 for git. Fail-safe: no git / no rdv / no units → allow.
import { existsSync, readFileSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';

const precommit = process.argv.includes('--precommit');
const sh = (c) => { try { return execSync(c, { encoding: 'utf8' }); } catch { return ''; } };

// stop-hook loop protection: if a previous block already fired, allow the stop
if (!precommit) {
  let buf = ''; try { buf = readFileSync(0, 'utf8'); } catch {}
  try { if (JSON.parse(buf || '{}').stop_hook_active) process.exit(0); } catch {}
}

// -uall: without it git collapses untracked trees to the shallowest dir
// ("?? vendor/"), which sits ABOVE the unit roots we need to find
const raw = precommit
  ? sh('git diff --cached --name-only')
  : sh('git status --porcelain -uall').split('\\n').map((l) => l.slice(3)).join('\\n');
const changed = raw.split('\\n').filter(Boolean);

const units = new Set();
for (const f of changed) {
  // walk from the path ITSELF: untracked dirs arrive as "vendor/colors/" and
  // dirname-first would step over the unit root
  let d = resolve(f);
  for (let i = 0; i < 15 && d !== '/'; i++) {
    if (existsSync(d + '/sir.manifest.json')) { units.add(d); break; }
    d = dirname(d);
  }
}
if (!units.size) process.exit(0);

const rdv = sh('command -v rdv').trim();
if (!rdv) { console.error('rederive: rdv not on PATH — cannot verify touched units (npm i -g rederive)'); process.exit(0); }

const failed = [];
for (const u of units) {
  const r = spawnSync(rdv, ['check', u], { encoding: 'utf8' });
  if (r.status !== 0) failed.push(u + '\\n' + (r.stdout || '').split('\\n').slice(-6).join('\\n'));
}
if (!failed.length) process.exit(0);

if (precommit) {
  console.error('rederive pre-commit: rdv check FAILED on touched unit(s):\\n' + failed.join('\\n'));
  process.exit(1);
}
process.stdout.write(JSON.stringify({ decision: 'block',
  reason: 'rdv check FAILED on touched unit(s) — you are not done while a contract is red. Fix the ' +
          'implementation (never the oracle) or report the divergence as a finding. Failures:\\n' + failed.join('\\n') }));
process.exit(0);
`;

// ── seal layer ──────────────────────────────────────────────────────────────

const GH_ACTION = `# Installed by \`rdv init\` — the harness-agnostic seal: whatever agent (or human)
# builds here, unverified contract units cannot merge. Re-proves every vendored
# unit deterministically; no tokens, no AI, no network beyond npm install.
name: rederive verify
on: [push, pull_request]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm i -g rederive
      - name: rdv check every unit
        run: |
          set -e
          units=$(git ls-files | grep 'sir\\.manifest\\.json$' | grep -v node_modules || true)
          if [ -z "$units" ]; then
            echo "no rederive units yet — the gate is armed, nothing to verify"
            exit 0
          fi
          for m in $units; do
            dir=$(dirname "$m")
            echo "== rdv check $dir"
            rdv check "$dir"
          done
`;

const PRECOMMIT_MARK = '# rederive-verify (managed by rdv init)';
const PRECOMMIT_GENERIC_BODY = 'node "$(git rev-parse --show-toplevel)/.rederive/verify-changed.mjs" --precommit\n';

// ── writers ─────────────────────────────────────────────────────────────────

function markerMerge(existing: string, section: string): string {
  return mergeAtMarkers(existing, section, MARK_BEGIN, MARK_END);
}

function hookEntry(matcher: string | null, script: string) {
  const h = { type: 'command', command: `node "$CLAUDE_PROJECT_DIR/.rederive/${script}"` };
  return matcher === null ? { hooks: [h] } : { matcher, hooks: [h] };
}

interface ProfileSettings {
  /** The `{source: <descriptor>}` value to hand-write into extraKnownMarketplaces.rederive
   * — set ONLY on the fallback path. Undefined means "the claude CLI already wrote these
   * keys correctly; leave them alone," so this never clobbers what `claude plugin install`
   * itself produced. */
  marketplace?: unknown;
}

function mergeSettings(existing: any, profile?: ProfileSettings): any {
  const s = existing && typeof existing === 'object' ? existing : {};
  s.hooks = s.hooks || {};
  const ensure = (event: string, entry: any) => {
    s.hooks[event] = s.hooks[event] || [];
    const sig = JSON.stringify(entry.hooks[0].command);
    if (!s.hooks[event].some((e: any) => (e.hooks || []).some((h: any) => JSON.stringify(h.command) === sig)))
      s.hooks[event].push(entry);
  };
  ensure('PreToolUse', hookEntry('Edit|Write|MultiEdit|NotebookEdit', 'guard-contracts.mjs'));
  ensure('Stop', hookEntry(null, 'verify-changed.mjs'));
  if (profile) {
    if (profile.marketplace !== undefined) {
      // merge, never clobber: a value the consumer (or a prior init) already set wins
      s.extraKnownMarketplaces = s.extraKnownMarketplaces || {};
      if (s.extraKnownMarketplaces.rederive === undefined) s.extraKnownMarketplaces.rederive = profile.marketplace;
      s.enabledPlugins = s.enabledPlugins || {};
      if (s.enabledPlugins['rederive@rederive'] === undefined) s.enabledPlugins['rederive@rederive'] = true;
    }
  }
  return s;
}

/** What a run of rdv init carries from step to step: where it works, what was asked, what it found, and the report it builds. */
interface InitCtx {
  root: string; opts: InitOptions; out: string[];
  /** plan only: nothing is written */
  dryRun: boolean;
  /** the person was asked and did not say yes */
  declined: boolean;
  useProfile: boolean; profilesDir: string; profileDir: string | null;
  refreshTargets: Set<string>; priorLock: ReturnType<typeof readLock>;
  applied: ReturnType<typeof applyProfile> | null;
  marketplaceDescriptor: unknown; pluginWire: PluginWireResult | null;
}
type InitStepFn = (c: InitCtx) => number | undefined | Promise<number | undefined>;

/** Put one file of the frame in place (or, in a plan, say what would happen) and report the line. */
function initWrite(c: InitCtx, rel: string, content: string, { exec = false, skipIfExists = false, label = null }: { exec?: boolean; skipIfExists?: boolean; label?: string | null } = {}): void {
  const p = join(c.root, rel);
  const exists = existsSync(p);
  // a file that is to be left alone when it is there is never read
  const same = exists && !skipIfExists && readFileSync(p, 'utf8') === content;
  const step = initWriteStep({ rel, label, skipIfExists, exists, same });
  const todo = initWriteDo(step.write, rel, c.dryRun, exec);
  if (todo.write) { mkdirSync(join(c.root, todo.dir), { recursive: true }); writeFileSync(p, content); }
  if (todo.exec) chmodSync(p, 0o755);
  c.out.push(step.line);
}

/** One of CLAUDE.md / AGENTS.md: adopt an unmanaged copy of the section, or merge the section at its markers.
 *  Answers the lines an adopt kept, for the next file to mirror. */
function initSectionFile(c: InitCtx, f: string, section: string, sharedKeptLines: string[]): string[] {
  const p = join(c.root, f);
  const prev = existsSync(p) ? readFileSync(p, 'utf8') : '';
  // Duplication guard: only relevant before a marker block exists here — once one does,
  // this IS the managed section and the normal update-in-place merge below is correct.
  const dup = !prev.includes(MARK_BEGIN) ? findUnmanagedDuplicate(prev, section) : null;
  if (dup) {
    // --adopt must never SILENTLY drop content: a genericized profile section rewrites
    // almost every sentence, so replacing the unmanaged block wholesale would steamroll
    // whatever project-specific substance (a rule the profile no longer has, a citation
    // into the project's own design doc) the managed section doesn't represent. Compute
    // what would be lost regardless of whether --adopt was even passed, so a plain plan
    // shows it too — the trunc60/quote/list formatting is shared by both message shapes.
    const unmanagedText = prev.split('\n').slice(dup.startLine, dup.endLine).join('\n');
    const keptLines = extractKeptContent(unmanagedText, section);
    const todo = adoptDecision(!!c.opts.adopt, !!c.opts.forceAdopt, c.dryRun, keptLines, sharedKeptLines);
    if (todo.write) writeFileSync(p, replaceUnmanagedBlock(prev, dup, section, todo.kept));
    c.out.push(...adoptLines(todo.mode, f, dup.heading, keptLines, !c.dryRun));
    return todo.shared;
  }
  const merged = mirrorRules(markerMerge(prev, section), sharedKeptLines, !!c.opts.adopt, !!c.opts.forceAdopt);
  const next = merged.text;
  if (prev !== next && !c.dryRun) writeFileSync(p, next);
  c.out.push(markerLine(f, !!prev, prev.includes(MARK_BEGIN), merged.mirrored, prev !== next));
  return sharedKeptLines;
}

/** --refresh for one file the profile ships: decide, report, and do what the word refreshWrite says. */
function initRefreshOne(c: InitCtx, rel: string): void {
  const src = join(c.profileDir!, rel);
  const profileContent = readFileSync(src);
  const profileSha = sha256(profileContent);
  const dest = join(c.root, rel);
  const existingContent = existsSync(dest) ? readFileSync(dest) : null;
  const existingSha = existingContent ? sha256(existingContent) : null;
  const action = refreshAction(existingSha, profileSha, c.priorLock?.profileFiles?.[rel] ?? null, !!c.opts.force);
  c.out.push(refreshLine(action, rel, existingContent ? diffHint(existingContent, profileContent) : ''));
  // a refused file gets NO baseline recorded: this run's normal applyProfile walk also
  // skips this path (it's a refresh target), so if the existing digest were recorded now,
  // the VERY NEXT --refresh attempt — even with nothing else touching the file in
  // between — would see "unchanged since [this now-updated] init" and silently
  // succeed, legitimizing the refusal it just gave. Leaving it unrecorded means the
  // next attempt sees no baseline at all, which correctly refuses again too, keeping
  // the refusal stable until either --force is used or a NORMAL (non-refresh) init
  // re-confirms the file's current state as the new trusted baseline.
  const todo = refreshWrite(action, rel, c.dryRun);
  if (todo.write) { mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, profileContent); }
  if (todo.exec === 'must') chmodSync(dest, 0o755);
  if (todo.exec === 'try') { try { chmodSync(dest, 0o755); } catch { /* best-effort */ } }
  if (todo.baseline) c.applied!.profileFileShas[rel] = profileSha; // what is on disk after this decision (or would be, post-dry-run)
}

/** The text of a file as the profile ships it; none when there is no profile or it does not ship the file. */
function profileText(profileDir: string | null, relPath: string): string | null {
  const shipped = profileDir ? readProfileFile(profileDir, relPath) : null;
  return shipped ? shipped.toString('utf8') : null;
}

/** Every step rdv init can take, by the name the word initSteps gives it. A step that answers a number ends the run with that exit code. */
const INIT_STEPS: Record<string, InitStepFn> = {
  refuseArgs: () => { console.error('rdv init: --lang and --type must both be given'); return 1; },
  noProfile: (c) => {
    const available = listProfiles(c.profilesDir);
    console.error(`rdv init: no profile '${c.opts.lang}-${c.opts.type}' in ${c.profilesDir}`);
    console.error(available.length ? `  available: ${available.join(', ')}` : '  (no profiles found there)');
    return 1;
  },
  // SAFETY GATE (2026-09-28 incident): a bare `rdv init` — no --lang/--type — is a blind,
  // opinionated mutation of whatever directory happens to be cwd. `init --help` printed no
  // help and instead silently wrote the generic npm-flavored frame into a Rust repo. --dry-run
  // always wins (plan only, exit 0, either path). --lang/--type is EXEMPT from the gate
  // — choosing a profile is itself the explicit ask, same as before this fix.
  confirm: async (c) => {
    const proceed = await confirmYesNo(
      'rdv init will write the generic rederive frame into this directory (CLAUDE.md/AGENTS.md ' +
      'section, .rederive/* hooks, a Stop + PreToolUse hook in .claude/settings.json, a git ' +
      'pre-commit hook). Proceed? [y/N] ');
    if (!proceed) { c.dryRun = true; c.declined = true; }
    return undefined;
  },
  // non-interactive (a script, an agent, CI) and no --yes: plan, don't touch
  planOnly: (c) => { c.dryRun = true; return undefined; },
  // --refresh: resolve targets and read the PRIOR lock (the baseline for the local-edit
  // check) before anything below touches the filesystem or the lock.
  profileFiles: (c) => {
    c.refreshTargets = c.opts.refresh?.length ? expandRefreshTargets(c.profileDir!, c.opts.refresh) : new Set<string>();
    c.priorLock = c.refreshTargets.size ? readLock(c.root) : null;
    c.applied = applyProfile(c.root, c.profileDir!, c.dryRun, c.refreshTargets.size ? c.refreshTargets : undefined);
    return undefined;
  },
  // prompt layer — a profile's CLAUDE.section.md, if shipped, IS the marker-managed
  // section (it supersedes the generic FRAME_SECTION; it is profile-specific by design).
  // `{{contract}}` names whichever contract file init actually left in place — never a
  // profile default that a pre-existing contract caused applyProfile to skip.
  // AGENTS.md mirrors only the managed block by default — a non-Claude agent reading it would
  // never see a Project-rules line CLAUDE.md's own --adopt kept, since AGENTS.md rarely has
  // the SAME unmanaged duplicate to detect on its own. Whatever CLAUDE.md's adopt (processed
  // first) keeps is mirrored into AGENTS.md's normal marker-merge too — mirroring is
  // cheap, and a pointer-only line would be one more place for the two files to drift apart.
  sections: (c) => {
    const contract = c.useProfile ? resolveContractName(c.root, c.profileDir, c.opts.type) : '';
    const claudeSectionResolved = c.applied?.claudeSection?.replaceAll('{{contract}}', contract) ?? null;
    const section = managedSection(claudeSectionResolved, FRAME_SECTION, MARK_BEGIN, MARK_END);
    let sharedKeptLines: string[] = [];
    for (const f of ['CLAUDE.md', 'AGENTS.md']) sharedKeptLines = initSectionFile(c, f, section, sharedKeptLines);
    return undefined;
  },
  // Legacy per-project agent roster. --lang/--type path: the plugin ships the current v0.5
  // roster as rederive:sir-*, so NOTHING here is written — but any `sir-*.md` ALREADY
  // present (files or symlinks; ours from a prior no-profile init, or anyone's) shadows or
  // drifts from the plugin's roster and is flagged, never silently deleted, unless the
  // consumer explicitly asked for that with --prune-agents.
  staleAgents: (c) => {
    const agentsDir = join(c.root, '.claude/agents');
    const found = existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => /^sir-.*\.md$/.test(f)).sort() : [];
    const stale = staleAgents(found.map((name) => {
      const st = lstatSync(join(agentsDir, name));
      return { name, plain: st.isFile() || st.isSymbolicLink() };
    }), !!c.opts.pruneAgents);
    if (!c.dryRun) for (const rel of stale.remove) unlinkSync(join(c.root, rel));
    c.out.push(...stale.lines);
    return undefined;
  },
  // NO-profile path: write the generic Write-only re-emitters exactly as before.
  genericAgents: (c) => {
    initWrite(c, '.claude/agents/sir-reemitter.md', AGENT_REEMITTER, { skipIfExists: true });
    initWrite(c, '.claude/agents/sir-reemitter-cr.md', AGENT_REEMITTER_CR, { skipIfExists: true });
    return undefined;
  },
  // profile scaffolding: everything except CLAUDE.section.md/profile.json, write-only-if-absent
  profileLines: (c) => {
    if (!c.applied) return undefined;
    c.out.push(...c.applied.lines);
    // git can't carry empty dirs, so the profile's own file list never creates units/,
    // observer/ — do it here, once, only when they're not already there.
    c.out.push(...ensureScaffoldDirs(c.root, undefined, c.dryRun));
    return undefined;
  },
  // --refresh: force-sync specific profile-shipped paths init's normal write-only-if-absent
  // rule would otherwise never touch again. applyProfile skipped these paths entirely (no
  // line, no write) above — this is the ONLY place that decides and reports on them, using
  // the PRIOR lock's profileFiles as the "unchanged since last init" baseline.
  refresh: (c) => {
    if (!c.applied) return undefined;
    for (const raw of c.opts.refresh ?? []) {
      const rel = raw.replace(/\/+$/, '');
      if (!c.profileDir || !existsSync(join(c.profileDir, rel))) c.out.push(`  ! --refresh ${raw}: not shipped by this profile`);
    }
    // profileFileShas here records what's ACTUALLY on disk after THIS decision, same
    // discipline as applyProfile — never the profile's bytes unconditionally, or the very
    // next profile update would make an untouched file look "locally edited" on its own.
    for (const rel of [...c.refreshTargets].sort()) initRefreshOne(c, rel);
    return undefined;
  },
  // hook layer — a profile's OWN guard-contracts.mjs/verify-changed.mjs, when it ships one,
  // installs INSTEAD of the generic npm-era frame scripts (which look for sir.manifest.json
  // and run `rdv check` — i.e. enforce nothing on a v0.5 Rust repo that has neither).
  // applyProfile excludes these paths from its own walk so they are resolved exactly once,
  // here, never copied-then-immediately-overwritten by the generic template.
  hooks: (c) => {
    const guardHook = frameFile(profileText(c.profileDir, '.rederive/guard-contracts.mjs'), GUARD_SCRIPT);
    const verifyHook = frameFile(profileText(c.profileDir, '.rederive/verify-changed.mjs'), VERIFY_SCRIPT);
    initWrite(c, '.rederive/guard-contracts.mjs', guardHook.content, { exec: true, label: guardHook.label });
    initWrite(c, '.rederive/verify-changed.mjs', verifyHook.content, { exec: true, label: verifyHook.label });
    return undefined;
  },
  // Plugin wiring: measured live that hand-writing extraKnownMarketplaces/enabledPlugins
  // does NOT install a plugin — a fresh session saw no rederive:* agents. The real
  // mechanism is the `claude` CLI itself, run at PROJECT scope (never touches the user's
  // global install). Falls back to a best-effort settings.json write only when `claude`
  // isn't on PATH or the commands fail. In dry-run, never invokes `claude` at all — even
  // `marketplace add` mutates real state, so there is no side-effect-free way to "preview" it.
  plugin: (c) => {
    c.marketplaceDescriptor = parseMarketplaceArg(c.opts.marketplace);
    c.pluginWire = wirePlugin(c.root, c.marketplaceDescriptor, marketplaceAddArg(c.marketplaceDescriptor), c.dryRun);
    c.out.push(...c.pluginWire.lines);
    return undefined;
  },
  settings: (c) => {
    const settingsPath = join(c.root, '.claude/settings.json');
    let settings = {};
    if (existsSync(settingsPath)) { try { settings = JSON.parse(readFileSync(settingsPath, 'utf8')); } catch { console.error(`  ! .claude/settings.json is not valid JSON — hooks NOT installed; fix it and re-run`); settings = null as any; } }
    if (settings !== null) {
      const merged = JSON.stringify(mergeSettings(settings, c.useProfile ? { marketplace: c.pluginWire?.settingsMarketplace } : undefined), null, 2) + '\n';
      initWrite(c, '.claude/settings.json', merged);
    }
    return undefined;
  },
  // seal layer — same profile-vs-generic resolution as the hook layer, for the same reason.
  ghAction: (c) => {
    const ghAction = frameFile(profileText(c.profileDir, '.github/workflows/rederive-verify.yml'), GH_ACTION);
    initWrite(c, '.github/workflows/rederive-verify.yml', ghAction.content, { label: ghAction.label });
    return undefined;
  },
  // the pre-commit BODY (what actually runs) comes from the profile's .rederive/pre-commit
  // when shipped; that source file is also copied into the repo as a tracked reference,
  // exactly like guard-contracts.mjs/verify-changed.mjs, so it's reviewable and committed —
  // not just a black box inside .git/. PRECOMMIT_MARK is always OUR wrapper's own header
  // line (never the body's), so "already wired" detection works regardless of body source.
  precommit: (c) => {
    const precommit = frameFile(profileText(c.profileDir, '.rederive/pre-commit'), `#!/bin/sh\n${PRECOMMIT_MARK}\n${PRECOMMIT_GENERIC_BODY}`);
    if (precommit.fromProfile) initWrite(c, '.rederive/pre-commit', precommit.content, { exec: true, label: 'profile hook' });
    // a profile's .rederive/pre-commit is a COMPLETE, self-contained script (its own shebang,
    // its own "managed by rdv init" comment) — install it verbatim. The generic body is just
    // the action line, so it still needs our shebang + mark wrapped around it. Either way
    // PRECOMMIT_MARK appears as a substring somewhere near the top, so "already wired"
    // detection below works unchanged regardless of which source this came from.
    const hookPath = join(c.root, '.git/hooks/pre-commit');
    const hasGit = existsSync(join(c.root, '.git'));
    // without .git there is no hook file either, so the hook's text alone says whether one is there
    const hook = existsSync(hookPath) ? readFileSync(hookPath, 'utf8') : null;
    const seal = precommitSeal(hasGit, hook, PRECOMMIT_MARK);
    if (seal.write) initWrite(c, '.git/hooks/pre-commit', precommit.content, { exec: true, label: precommit.label });
    if (seal.line !== null) c.out.push(seal.line);
    return undefined;
  },
  // judge lockfile — only when a profile was requested; a plain `rdv init` (no --lang/--type)
  // has no judge (lab/plugin) to lock, so it stays exactly as before. plugin.version
  // is a LIVE `claude plugin list --json` check (probeInstalledPlugin), not a manifest read —
  // marketplace is re-read from the settings.json (a plain read, safe even in dry-run) just
  // written, so the lock records exactly what's on disk whether the CLI wrote it or we did.
  lock: (c) => {
    const hadLock = existsSync(join(c.root, 'rederive.lock'));
    let settings: unknown = null;
    try { settings = JSON.parse(readFileSync(join(c.root, '.claude/settings.json'), 'utf8')); } catch { /* no settings to read: the word falls back */ }
    const marketplaceForLock: unknown = lockMarketplace(settings, c.pluginWire, c.marketplaceDescriptor);
    const lock = buildLock({ root: c.root, lang: c.opts.lang!, type: c.opts.type!, profilesDir: c.profilesDir, marketplace: marketplaceForLock, profileFiles: c.applied?.profileFileShas });
    if (!c.dryRun) writeLock(c.root, lock);
    c.out.push(`  ${hadLock ? '~' : '+'} rederive.lock${c.dryRun ? ' (would be re-locked to the current judge)' : ' (re-locked to the current judge)'}`);
    return undefined;
  },
  report: (c) => {
    const outcome = initOutcome(c.dryRun, !!c.opts.dryRun, c.declined, c.out);
    for (const l of outcome.lines) console.log(l);
    return outcome.done ? outcome.code : undefined;
  },
  nextSteps: (c) => { console.log(initNextSteps(c.useProfile, !!c.pluginWire?.installed, c.useProfile ? marketplaceAddArg(c.marketplaceDescriptor) : '')); return undefined; },
  doctor: (c) => { console.log(''); cmdDoctor(c.root, { profilesDir: c.profilesDir }); return undefined; },
};

/** Run the named steps in order; the first that answers an exit code ends the run. */
async function runInitSteps(steps: string[], c: InitCtx): Promise<number> {
  for (const step of steps) { const code = await INIT_STEPS[step](c); if (code !== undefined) return code; }
  return 0;
}

/** What rdv init finds out before it plans its steps. --lang/--type profile scaffolding (ECOSYSTEM_KIT.md v0.2) is
 *  resolved up front so a missing profile halts before anything is written. */
function initFound(root: string, opts: InitOptions, planOnly: boolean): InitCtx {
  const useProfile = !!(opts.lang && opts.type);
  const profilesDir = opts.profilesDir ? resolve(opts.profilesDir) : defaultProfilesDir();
  const profileDir = useProfile ? findProfileDir(profilesDir, opts.lang!, opts.type!) : null;
  return { root, opts, out: [], dryRun: planOnly, declined: false, useProfile, profilesDir, profileDir, refreshTargets: new Set<string>(), priorLock: null, applied: null, marketplaceDescriptor: undefined, pluginWire: null };
}

/** rdv init: the word initSteps says which steps to take, in order, from the arguments and what was found; this runs them. */
export async function cmdInit(targetDir: string, opts: InitOptions = {}): Promise<number> {
  const gate = initGate(opts.lang ?? null, opts.type ?? null, !!opts.dryRun, !!opts.yes);
  const c = initFound(resolve(targetDir), opts, gate === 'plan');
  return runInitSteps(initSteps({ gate, profile: c.useProfile ? `${opts.lang}-${opts.type}` : null, profileDir: c.profileDir, tty: !!(process.stdin.isTTY && process.stdout.isTTY), refresh: opts.refresh?.length ?? 0 }), c);
}
