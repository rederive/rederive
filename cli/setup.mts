/**
 * rdv setup — set rederive up ONCE for this machine, then just open Claude Code anywhere and build.
 *
 *   rdv setup [--yes] [--mode full|vibe|locks|off] [--marketplace <path-or-repo>] [--dry-run]
 *       1. writes ~/.rederive/config.json: the mode for every project, and where THIS rdv lives (so the plugin's hooks
 *          run this binary and never whatever older `rdv` happens to be first on PATH)
 *       2. installs the rederive plugin for every project (user scope) through the real `claude plugin` commands
 *       3. reports what the full method can also use (sir-factory) and the one command that adds it
 *   rdv setup --here full|vibe|locks|off     this project's own answer (written to .rederive/config.json; it wins)
 *   rdv setup --status                  what is set up, and what a session in this directory will be told
 *
 * Nothing is written into a project by the global setup: no CLAUDE.md section, no hooks file, no lockfile. A project's
 * .rederive/ directory appears the first time something in it is locked. `rdv init` remains the explicit, per-repo
 * scaffold for a profile; setup is the transparent default.
 *
 * Like init, a bare `rdv setup` prints its plan and writes nothing unless it runs at a TTY (it asks) or is given --yes.
 */
import { existsSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { which, packageRoot, rdvInfo } from './lib/judge.mts';
import { MODES, globalConfigPath, globalHome, projectConfigPath, readGlobalConfig, readProjectConfig, writeConfig, modeFor, sessionBrief, verifierFor } from './locks/config.mjs';
import { briefSettings } from './locks/settings.mjs';
import { nodeLine } from './words/setup/nodeLine.mjs';
import { setupStatusLines } from './words/setup/setupStatusLines.mjs';
import { setupPlan } from './words/setup/setupPlan.mjs';
import { setupDone } from './words/setup/setupDone.mjs';
import { setupVerifierStep } from './words/setup/setupVerifierStep.mjs';
import { setupHereStep } from './words/setup/setupHereStep.mjs';
import { setupAsideStep } from './words/setup/setupAsideStep.mjs';
import { setupSteps } from './words/setup/setupSteps.mjs';
import { setupAnswerYes } from './words/setup/setupAnswerYes.mjs';
import { modeFault } from './words/setup/modeFault.mjs';
import { verifierSaved } from './words/setup/verifierSaved.mjs';
import { flagValue } from './words/shared/flagValue.mjs';
import { pluginOutcome } from './words/setup/pluginOutcome.mjs';
import { olderRdvSuspect } from './words/setup/olderRdvSuspect.mjs';
import { olderRdvLines } from './words/setup/olderRdvLines.mjs';

export const SETUP_USAGE = [
  '  rdv setup [--yes] [--mode full|vibe|locks|off] [--marketplace <path-or-repo>] [--dry-run]',
  '                set rederive up once for this machine: a global setting, and the plugin installed for every project.',
  '                After it, open Claude Code in any project and build as usual. `full` (the default) locks before',
  '                changing, reuses the project dictionary and builds what matters as verified parts; `vibe` builds fast and',
  '                leaves every new piece of logic as a named draft with written rules, to harden later; `locks` stops at',
  '                locking; `off` keeps the plugin installed but silent. Bare: prints the plan only (unless at a TTY)',
  '  rdv setup --verifier <https://…> [--token-file <path>]      (--verifier off forgets it)',
  '                remember a held-out verifier (infra/verifier). After it, `rdv replay` asks the verifier, and sessions',
  '                are told to run the held-out check. The token stays in its file (default ~/.rederive/verifier-token)',
  '  rdv setup --here full|vibe|locks|off',
  '                this project\'s own answer; it wins over the global setting',
  '  rdv setup --status',
  '                what is set up, and what a session started in this directory will be told',
].join('\n');

const optOf = (argv: string[], name: string): string | undefined => flagValue(argv, name, null) ?? undefined;

/** Where the plugin comes from: a checkout that carries the marketplace file installs from itself (so a development
 *  branch is what gets installed); the published package installs from the public repository. */
export function defaultMarketplace(): string {
  const root = packageRoot();
  return existsSync(join(root, '.claude-plugin', 'marketplace.json')) && existsSync(join(root, 'plugins', 'rederive', '.claude-plugin', 'plugin.json')) ? root : 'rederive/rederive';
}

function status(cwd: string, env: NodeJS.ProcessEnv): number {
  const g = readGlobalConfig(env), here = readProjectConfig(cwd), mode = modeFor(cwd, env);
  const v = verifierFor(cwd, env);
  for (const l of setupStatusLines({
    setup: g ? { setupAt: String(g.setupAt), mode: String(g.mode), rdvPath: String(g.rdv?.path), rdvMissing: !!(g.rdv?.path && !existsSync(g.rdv.path)) } : null,
    here: here?.mode ? String(here.mode) : null,
    verifier: v ? { url: String(v.url), hasToken: !!v.token, tokenFile: v.tokenFile ?? null } : null,
  })) console.log(l);
  console.log(mode && mode !== 'off' ? `\nA Claude Code session started here is told:\n\n${sessionBrief(mode, { verifier: Boolean(verifierFor(cwd, env)), ...briefSettings(cwd, env) })}` : '\nA Claude Code session started here is told nothing by rederive.');
  return 0;
}

/** What a run of rdv setup carries from step to step: its arguments, where it runs, and (once it sets the machine up) what it found. */
interface SetupCtx { argv: string[]; cwd: string; env: NodeJS.ProcessEnv; mode: string; marketplace: string; bin: string; info: { path: string; version?: unknown }; claude: boolean; configPath: string; pluginOk: boolean }
type SetupStepFn = (c: SetupCtx) => number | undefined | Promise<number | undefined>;

const has = (argv: string[], ...names: string[]): boolean => names.some((n) => argv.includes(n));
const optOrNone = (argv: string[], name: string): string | null => flagValue(argv, name, null);
const globalOrEmpty = (env: NodeJS.ProcessEnv): Record<string, unknown> => (readGlobalConfig(env) ?? {}) as Record<string, unknown>;
/** Whether a text reads as an address whose scheme is http or https. */
function webAddress(url: string | null): boolean { try { return /^https?:$/.test(new URL(url ?? '').protocol); } catch { return false; } }
/** The file that IS this rdv (dist/cli.cjs when installed or built): the plugin's hooks run exactly this one. */
function thisRdv(): string { const bin = resolve(process.argv[1] ?? ''); try { return realpathSync(bin); } catch { return bin; } }
function realOrSame(p: string | null): string | null { try { return realpathSync(p as string); } catch { return p; } }

/** What rdv setup finds out before it sets the machine up. */
function setupFound(argv: string[], cwd: string, env: NodeJS.ProcessEnv): SetupCtx {
  const mode = optOf(argv, '--mode') ?? readGlobalConfig(env)?.mode ?? 'full';
  const bin = thisRdv();
  return { argv, cwd, env, mode, marketplace: optOf(argv, '--marketplace') ?? defaultMarketplace(), bin, info: { ...rdvInfo(), path: bin }, claude: !!which('claude'), configPath: globalConfigPath(env), pluginOk: false };
}

/** One `claude` command of the plugin install, shown as it runs; its exit status (none when it did not end by itself). */
function claudeRun(env: NodeJS.ProcessEnv, args: string[]): number | null {
  const r = spawnSync('claude', args, { encoding: 'utf8', env }); console.log(`  → claude ${args.join(' ')}`);
  for (const l of `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').filter(Boolean)) console.log(`      ${l}`);
  return r.status;
}

/** The agent's shell runs whatever `rdv` is first on PATH; if that is an older install, the lines that say so and give the fix. */
function olderRdv(bin: string): string[] {
  const first = which('rdv');
  if (!olderRdvSuspect(first, realOrSame(first), bin)) return [];
  return olderRdvLines(first as string, spawnSync(first as string, ['--help'], { encoding: 'utf8' }).stdout ?? '', packageRoot(), existsSync(join(packageRoot(), '.git')));
}

/** Every step rdv setup can take, by the name the words setupAsideStep and setupSteps give it. A step that answers a number ends the run with that exit code. */
const SETUP_STEPS: Record<string, SetupStepFn> = {
  usage: () => { console.log(SETUP_USAGE); return 0; },
  status: (c) => status(c.cwd, c.env),
  forgetVerifier: (c) => { const { verifier: _gone, ...rest } = globalOrEmpty(c.env); writeConfig(globalConfigPath(c.env), rest); console.log('Held-out verifier: forgotten. Sessions are no longer told about one.'); return 0; },
  refuseVerifier: () => { console.error('rdv setup --verifier: give the verifier\'s address (https://…), or `off` to forget it'); return 2; },
  keepVerifier: (c) => {   // remember the held-out verifier: its address, and where its token is kept
    const url = optOf(c.argv, '--verifier') as string; const g = globalOrEmpty(c.env);
    const tokenFile = resolve(optOf(c.argv, '--token-file') ?? join(globalHome(c.env), 'verifier-token'));
    writeConfig(globalConfigPath(c.env), { ...g, verifier: { url, tokenFile } });
    console.log(verifierSaved(String(url), tokenFile, existsSync(tokenFile))); return 0;
  },
  refuseHere: (c) => { console.error(modeFault('--here', optOrNone(c.argv, '--here'), MODES)); return 2; },
  writeHere: (c) => {
    const here = optOf(c.argv, '--here') as string;
    const p = projectConfigPath(resolve(c.cwd)); writeConfig(p, { ...(readProjectConfig(resolve(c.cwd)) ?? {}), mode: here });
    console.log(`This project: ${here}.  (${p})`); return 0;
  },
  refuseMode: (c) => { console.error(modeFault('--mode', c.mode, MODES)); return 2; },
  devNote: () => { console.log('note: this is a development run (tsx). The hooks need the built file: npm run build, then node dist/cli.cjs setup\n'); return undefined; },
  plan: (c) => { for (const l of setupPlan({ configPath: c.configPath, mode: c.mode, rdvPath: c.info.path, version: String(c.info.version), claude: c.claude, marketplace: c.marketplace })) console.log(l); return undefined; },
  dryRun: () => { console.log('Dry run: nothing written.'); return 0; },
  planOnly: () => { console.log('This is the plan only. Run `rdv setup --yes` to do it.'); return 0; },
  ask: async () => {
    const rl = createInterface({ input: process.stdin, output: process.stdout }); const answer = await rl.question('Go ahead? [y/N] '); rl.close();
    if (setupAnswerYes(answer)) return undefined;
    console.log('Nothing written.'); return 0;
  },
  writeConfig: (c) => {
    writeConfig(c.configPath, { ...globalOrEmpty(c.env), mode: c.mode, rdv: { path: c.info.path, version: c.info.version }, setupAt: new Date().toISOString().slice(0, 10) });
    console.log(`  ✓ wrote ${c.configPath}`); return undefined;
  },
  plugin: (c) => {
    claudeRun(c.env, ['plugin', 'marketplace', 'add', c.marketplace]);   // "already added" is fine: the install below is what must succeed
    const installed = claudeRun(c.env, ['plugin', 'install', 'rederive@rederive', '--scope', 'user']);
    // an install over an existing one succeeds without re-recording its version, so always follow with an update: after
    // setup, the installed plugin IS this marketplace's version (found on the first real run: 0.5.6 stayed recorded)
    const outcome = pluginOutcome(installed, claudeRun(c.env, ['plugin', 'update', 'rederive@rederive']));
    c.pluginOk = outcome.ok; console.log(outcome.line); return undefined;
  },
  tools: (c) => {
    console.log('');
    console.log(nodeLine(process.versions.node));
    for (const l of olderRdv(c.bin)) console.log(l);
    return undefined;
  },
  done: (c) => { const done = setupDone(c.mode, c.claude, c.pluginOk); for (const l of done.lines) console.log(l); return done.code; },
};

/** Run the named steps in order; the first that answers an exit code ends the run. */
async function runSetupSteps(steps: string[], c: SetupCtx): Promise<number> {
  for (const step of steps) { const code = await SETUP_STEPS[step](c); if (code !== undefined) return code; }
  return 0;
}

/** rdv setup: the words setupAsideStep and setupSteps say which steps to take, in order; this runs them. */
export async function cmdSetup(argv: string[], cwd: string = process.cwd(), env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const aside = setupAsideStep(has(argv, '--help', '-h'), has(argv, '--status'),
    setupVerifierStep(has(argv, '--verifier'), optOrNone(argv, '--verifier'), webAddress(optOrNone(argv, '--verifier'))),
    setupHereStep(has(argv, '--here'), optOrNone(argv, '--here'), MODES));
  if (aside) return runSetupSteps([aside], { argv, cwd, env } as SetupCtx);
  const c = setupFound(argv, cwd, env);
  return runSetupSteps(setupSteps({ mode: c.mode, modes: MODES, devRun: /\.mts$/.test(c.bin), args: argv, tty: !!process.stdin.isTTY, claude: c.claude }), c);
}
