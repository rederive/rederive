// Tests for hooks/locks.mjs — the wrapper the plugin's SessionStart / PostToolUse / Stop hooks run. Its contract is about
// what it does NOT say: silence without locks, silence without rdv, and never an old rdv's usage text in a session.
// Run: node --test plugins/rederive/tests/locks-hook.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HOOK = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'locks.mjs');
const repo = ({ locks }) => { const d = mkdtempSync(join(tmpdir(), 'rdv-lockhook-')); if (locks) mkdirSync(join(d, '.rederive', 'units', 'x'), { recursive: true }); return d; };
const fakeRdv = (dir, script) => { const bin = join(dir, 'node_modules', '.bin'); mkdirSync(bin, { recursive: true }); writeFileSync(join(bin, 'rdv'), `#!/bin/sh\n${script}\n`); chmodSync(join(bin, 'rdv'), 0o755); };
const NO_HOME = mkdtempSync(join(tmpdir(), 'rdv-lockhook-nohome-'));   // never the real ~/.rederive
const run = (dir, payload, home = NO_HOME) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ cwd: dir, ...payload }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir, REDERIVE_HOME: home, PATH: '/usr/bin:/bin' } });
const globalHome = (config) => { const h = mkdtempSync(join(tmpdir(), 'rdv-lockhook-home-')); writeFileSync(join(h, 'config.json'), JSON.stringify(config)); return h; };

test('a project with no locks: silent, exit 0, and rdv is never started', () => {
  const dir = repo({ locks: false }); fakeRdv(dir, 'echo SHOULD-NOT-RUN; exit 2');
  for (const hook_event_name of ['SessionStart', 'PostToolUse', 'Stop']) { const r = run(dir, { hook_event_name, tool_input: { file_path: join(dir, 'a.js') } }); assert.equal(r.status, 0); assert.equal(r.stdout + r.stderr, ''); }
});

test('locks but no rdv anywhere: silent, exit 0', () => {
  const r = run(repo({ locks: true }), { hook_event_name: 'PostToolUse', tool_input: { file_path: '/nowhere/a.js' } });
  assert.equal(r.status, 0); assert.equal(r.stdout + r.stderr, '');
});

test('an rdv too old to know lock-hook: its usage text never reaches the session; one true line at session start only', () => {
  const dir = repo({ locks: true }); fakeRdv(dir, 'echo "usage: rdv <check|vis|audit|resynth> <pkgdir>"; exit 0');
  const start = run(dir, { hook_event_name: 'SessionStart' });
  assert.equal(start.status, 0); assert.match(start.stdout, /no `rdv` here is new enough/); assert.doesNotMatch(start.stdout, /usage:/);
  const edit = run(dir, { hook_event_name: 'PostToolUse', tool_input: { file_path: join(dir, 'a.js') } });
  assert.equal(edit.status, 0); assert.equal(edit.stdout + edit.stderr, '');
});

test('a STOP from rdv is passed back as exit 2 with its text; anything else is exit 0', () => {
  const dir = repo({ locks: true }); fakeRdv(dir, 'echo "STOP  shipping in ship.mjs" >&2; exit 2');
  const r = run(dir, { hook_event_name: 'PostToolUse', tool_input: { file_path: join(dir, 'ship.mjs') } });
  assert.equal(r.status, 2); assert.match(r.stderr, /STOP {2}shipping/);
  const ok = repo({ locks: true }); fakeRdv(ok, 'echo "Project dictionary: 1 word(s)"; exit 0');
  const s = run(ok, { hook_event_name: 'SessionStart' }); assert.equal(s.status, 0); assert.match(s.stdout, /Project dictionary/);
});

test('set up globally: a session in a project with no locks still reaches rdv, through the rdv that setup recorded', () => {
  const dir = repo({ locks: false }); const tool = mkdtempSync(join(tmpdir(), 'rdv-lockhook-tool-')); const rdv = join(tool, 'rdv');
  writeFileSync(rdv, '#!/bin/sh\necho "rederive is on for this project."\n'); chmodSync(rdv, 0o755);
  const home = globalHome({ mode: 'full', rdv: { path: rdv } });
  const start = run(dir, { hook_event_name: 'SessionStart' }, home); assert.equal(start.status, 0); assert.match(start.stdout, /rederive is on/);
  const edit = run(dir, { hook_event_name: 'PostToolUse', tool_input: { file_path: join(dir, 'a.js') } }, home); assert.equal(edit.stdout + edit.stderr, '', 'no locks: nothing to check after an edit');
});

test('a project that said off hears nothing, locks or not, whatever the global setting', () => {
  const dir = repo({ locks: true }); fakeRdv(dir, 'echo SHOULD-NOT-RUN; exit 2'); writeFileSync(join(dir, '.rederive', 'config.json'), JSON.stringify({ mode: 'off' }));
  const home = globalHome({ mode: 'full' });
  for (const hook_event_name of ['SessionStart', 'PostToolUse', 'Stop']) { const r = run(dir, { hook_event_name, tool_input: { file_path: join(dir, 'a.js') } }, home); assert.equal(r.status, 0); assert.equal(r.stdout + r.stderr, ''); }
});

test('an old rdv pinned in the project is skipped, not obeyed: the newer one that setup recorded answers', () => {
  const dir = repo({ locks: true }); fakeRdv(dir, 'echo "usage: rdv <check|vis|audit|resynth> <pkgdir>"; exit 0');   // the project pins an old rederive
  const tool = mkdtempSync(join(tmpdir(), 'rdv-lockhook-tool-')); const rdv = join(tool, 'rdv'); writeFileSync(rdv, '#!/bin/sh\necho "Project dictionary: 1 word(s)"\n'); chmodSync(rdv, 0o755);
  const start = run(dir, { hook_event_name: 'SessionStart' }, globalHome({ mode: 'full', rdv: { path: rdv } }));
  assert.equal(start.status, 0); assert.match(start.stdout, /Project dictionary/); assert.doesNotMatch(start.stdout, /usage:|new enough/);
});
