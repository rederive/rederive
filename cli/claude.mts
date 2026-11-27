/**
 * `rdv claude [args…]` — the no-CLI-required on-ramp (ECOSYSTEM_KIT.md v0.2 item 4): report
 * whether the optional sir-factory is reachable, make sure the repo is
 * initialized (a rederive.lock or a managed CLAUDE.md section), then hand off to the real `claude`
 * binary with argv/stdio passed through untouched. This wrapper never installs anything
 * (`--install` is accepted for old scripts but installs nothing: sir-factory is installed with npm by the
 * user) and never launches with API-key billing on an emitter fleet (rederive
 * policy) unless the caller explicitly overrides it — a judgment call a human made, not one this
 * tool should make quietly on their behalf.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { which, probeFactory } from './lib/judge.mts';
import { readLock } from './lock.mts';
import { cmdInit, MARK_BEGIN } from './init.mts';
import { claudePlan } from './words/claude/claudePlan.mjs';
import { claudeAbsentLine } from './words/claude/claudeAbsentLine.mjs';

const OWN_FLAGS = new Set(['--init', '--install', '--allow-api-key']);

// A bare `rdv init --yes` writes the managed CLAUDE.md section but no rederive.lock (the lock records a PROFILE's judge, and a
// bare init has no profile). Either one means the repo is initialized — checking the lock alone re-ran init on every launch.
const isInitialized = (cwd: string) => !!readLock(cwd) || (() => { const p = join(cwd, 'CLAUDE.md'); try { return existsSync(p) && readFileSync(p, 'utf8').includes(MARK_BEGIN); } catch { return false; } })();

export async function cmdClaude(cwd: string, rawArgs: string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const hasFlag = (f: string) => rawArgs.includes(f);
  const passthrough = rawArgs.filter((a) => !OWN_FLAGS.has(a));

  // gather, then ask the plan (claudePlan, a held word): a refusal, or what to say first and whether to run rdv init.
  // sir-factory (the v0.5 unit-loop verifier) is OPTIONAL: say when it is missing and what still works, never auto-install
  // (the old @rederive/lab target was a 404; sir-factory
  // is the user's own `npm i`, found the way tools/lab finds it — $SIR_FACTORY, ./node_modules, PATH)
  const apiKey = !!env.ANTHROPIC_API_KEY, allowKey = hasFlag('--allow-api-key');
  const looked = !(apiKey && !allowKey);   // nothing is probed for a launch that is refused
  const absent = looked ? [
    // only a project built on a profile uses it (its tools/lab drives it); nobody else is told about a tool they do not need
    ...(existsSync(join(cwd, 'tools', 'lab')) && probeFactory(env, cwd).version === 'unknown' ? ['sir-factory'] : []),
  ] : [];
  const plan = claudePlan({ apiKey, allowKey, install: hasFlag('--install'), absentLine: claudeAbsentLine(absent), initialized: looked ? isInitialized(cwd) : true, init: hasFlag('--init') });
  if (plan.refusal !== null) { console.log(plan.refusal); return 1; }
  for (const l of plan.lines) console.log(l);
  // --init IS the explicit consent a bare `rdv init` otherwise requires (--yes) — the user already opted in by passing this flag to `rdv claude`.
  if (plan.runInit) await cmdInit(cwd, { yes: true });

  return new Promise<number>((res) => {
    const child = spawn('claude', passthrough, { cwd, env, stdio: 'inherit' });
    child.on('error', (e: any) => {
      console.error(`rdv claude: failed to launch claude: ${e?.message ?? e}`);
      res(1);
    });
    child.on('exit', (code, signal) => res(code ?? (signal ? 1 : 0)));
  });
}
