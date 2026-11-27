#!/usr/bin/env node
// rederive plugin — the lock hooks (SessionStart, PostToolUse, Stop). One job: hand the hook's payload to `rdv lock-hook`
// and pass its verdict back. `rdv lock-hook` prints the project dictionary at session start, raises a STOP when an edit
// changes what a locked function does, and checks once more before the turn ends (edits made through the shell never pass
// the edit hook).
//
// It is silent, exit 0, whenever it has nothing true to say: no locks in this project, no `rdv`, or an `rdv` too old to know
// `lock-hook`. An old binary answers an unknown command with its usage text; that text must never reach a session, so the
// binary is probed by what it prints, never trusted by name (the same rule as session-start.mjs).
import { existsSync, readFileSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

let input = ''; for await (const chunk of process.stdin) input += chunk;
let payload = {}; try { payload = JSON.parse(input) ?? {}; } catch { process.exit(0); }
const REPO = process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd();
// a shell command is looked at only when it could have written another language's source: no process is started for the rest.
// The words that mean "this may have" come from the language drivers on this machine (rdv writes them to drivers/watch.json).
if (payload.tool_name === 'Bash' && payload.hook_event_name === 'PostToolUse') {
  let watch = ['.rs', 'cargo', 'rustc']; try { const w = JSON.parse(readFileSync(join(process.env.REDERIVE_HOME || join(homedir(), '.rederive'), 'drivers', 'watch.json'), 'utf8')); if (Array.isArray(w) && w.every((x) => typeof x === 'string' && x)) watch = w; } catch { /* no driver was ever installed: the built-in language */ }
  const command = String(payload.tool_input?.command ?? ''); if (!watch.some((w) => command.includes(w))) process.exit(0);
}

// nothing is locked here: say nothing, and do not start a process for every edit
const hasLocks = (from) => { for (let d = from; ; d = dirname(d)) { if (existsSync(join(d, '.rederive', 'units')) || existsSync(join(d, '.rederive', 'denials.json'))) return true; if (dirname(d) === d) return false; } };
// before an edit there is one thing to ask: has a person denied it. Without a record of denials no process is started.
const hasDenials = (from) => { for (let d = from; ; d = dirname(d)) { if (existsSync(join(d, '.rederive', 'denials.json'))) return true; if (dirname(d) === d) return false; } };
if (payload.hook_event_name === 'PreToolUse' && !hasDenials(payload.tool_input?.file_path ? dirname(payload.tool_input.file_path) : process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd())) process.exit(0);
const where = payload.tool_input?.file_path ? dirname(payload.tool_input.file_path) : REPO;
// set up once with `rdv setup`: ~/.rederive/config.json holds the mode for every project and where rdv lives; a project's own
// .rederive/config.json wins. A project that said "off" hears nothing at all.
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const GLOBAL = readJson(join(process.env.REDERIVE_HOME || join(homedir(), '.rederive'), 'config.json'));
const mode = readJson(join(REPO, '.rederive', 'config.json'))?.mode ?? GLOBAL?.mode ?? null;
if (mode === 'off') process.exit(0);
const on = mode === 'full' || mode === 'locks' || mode === 'vibe';
// without locks there is nothing to check after an edit; the standing brief at session start is the only thing to say
if (!hasLocks(where) && !hasLocks(REPO) && !(on && payload.hook_event_name === 'SessionStart')) process.exit(0);

// Every rdv this machine offers, most local first: the project's own pinned copy, the path a rederive.lock records, the one
// `rdv setup` was run from, then PATH. The FIRST ONE THAT KNOWS `lock-hook` answers. An older copy earlier in the list is
// skipped, never obeyed: a project that pins rederive 0.5.x for `rdv check` must not switch the locks off for itself.
function candidates() {
  const out = []; const add = (p) => { if (p && existsSync(p) && !out.includes(p)) out.push(p); };
  add(join(REPO, 'node_modules', '.bin', 'rdv'));
  try { add(JSON.parse(readFileSync(join(REPO, 'rederive.lock'), 'utf8'))?.rdv?.path); } catch {}
  add(GLOBAL?.rdv?.path);
  try { add(execSync('command -v rdv', { encoding: 'utf8' }).trim()); } catch {}
  return out;
}
const tried = candidates(); if (!tried.length) process.exit(0);
let r = null;
for (const rdv of tried) {
  // a bundle file (dist/cli.cjs) is run with this node, so it needs no execute bit and no shebang lookup
  const [cmd, pre] = /\.[cm]?js$/.test(rdv) ? [process.execPath, [rdv]] : [rdv, []];
  const run = spawnSync(cmd, [...pre, 'lock-hook'], { input, encoding: 'utf8', cwd: REPO, timeout: 55000 });
  const said = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  if (run.error || /^\s*(usage:|rdv: unknown command)/i.test(said)) continue;   // too old to know lock-hook: its usage text never reaches a session
  r = run; break;
}
if (!r) {   // none of them knows lock-hook: one true line at session start, silence otherwise
  if (payload.hook_event_name === 'SessionStart') console.log(`rederive: no \`rdv\` here is new enough to check locked functions (looked at ${tried.join(', ')}). Run \`rdv setup\` from a current rederive.`);
  process.exit(0);
}
if (r.stdout) process.stdout.write(r.stdout);
if (r.stderr) process.stderr.write(r.stderr);
process.exit(r.status === 2 ? 2 : 0);
