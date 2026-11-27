// Tests for `rdv setup` (cli/setup.mts) and the standing session brief it switches on (cli/locks/config.mjs).
// Hermetic: REDERIVE_HOME points at a throwaway directory and `claude` is a recording stub, so nothing here touches the
// real ~/.rederive or this machine's installed plugins.
// Run: npx tsx --test cli/setup.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const RDV = join(dirname(fileURLToPath(import.meta.url)), 'rdv.mts');
const sandbox = ({ claude = true, installFails = false } = {}) => {
  const home = mkdtempSync(join(tmpdir(), 'rdv-setup-home-')), proj = mkdtempSync(join(tmpdir(), 'rdv-setup-proj-')), bin = mkdtempSync(join(tmpdir(), 'rdv-setup-bin-'));
  const log = join(bin, 'claude.log');
  if (claude) { writeFileSync(join(bin, 'claude'), `#!/bin/sh\necho "$@" >> "${log}"\n${installFails ? 'case "$*" in *"plugin install"*) echo "already installed" >&2; exit 1;; esac\n' : ''}exit 0\n`); chmodSync(join(bin, 'claude'), 0o755); }
  const env = { ...process.env, REDERIVE_HOME: home, PATH: `${bin}:/usr/bin:/bin` };
  const rdv = (args: string[], input?: string) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd: proj, env, encoding: 'utf8', input, timeout: 60_000 }); return { code: r.status, out: r.stdout, err: r.stderr }; };
  const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
  const config = () => JSON.parse(readFileSync(join(home, 'config.json'), 'utf8'));
  const session = () => rdv(['lock-hook'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: proj }));
  return { home, proj, rdv, calls, config, session };
};

test('without --yes and without a terminal, setup prints its plan and writes nothing; --dry-run the same', () => {
  const s = sandbox();
  for (const args of [['setup'], ['setup', '--dry-run'], ['setup', '--dry-run', '--yes']]) { const r = s.rdv(args); assert.equal(r.code, 0); assert.match(r.out, /once for this machine/); }
  assert.equal(existsSync(join(s.home, 'config.json')), false); assert.deepEqual(s.calls(), []);
});

test('setup --yes writes the global setting, records this rdv, and installs the plugin for every project', () => {
  const s = sandbox(); const r = s.rdv(['setup', '--yes', '--marketplace', 'rederive/rederive']);
  assert.equal(r.code, 0, r.out + r.err);
  const c = s.config(); assert.equal(c.mode, 'full'); assert.ok(existsSync(c.rdv.path), 'the recorded rdv exists'); assert.match(c.setupAt, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(s.calls(), ['plugin marketplace add rederive/rederive', 'plugin install rederive@rederive --scope user', 'plugin update rederive@rederive']);
  assert.match(r.out, /Open Claude Code in any project and build as usual/);
  assert.equal(existsSync(join(s.proj, '.rederive')), false, 'nothing is written into a project');
});

test('an already-installed plugin is updated instead; no claude at all is said plainly and still writes the setting', () => {
  const again = sandbox({ installFails: true }); const r = again.rdv(['setup', '--yes', '--marketplace', 'rederive/rederive']);
  assert.equal(r.code, 0, r.out); assert.equal(again.calls().at(-1), 'plugin update rederive@rederive');
  const none = sandbox({ claude: false }); const n = none.rdv(['setup', '--yes']);
  assert.equal(n.code, 0); assert.match(n.out, /not on PATH/); assert.equal(none.config().mode, 'full');
});

test('once set up, every session is told how to build, even in a project with nothing locked', () => {
  const s = sandbox(); assert.equal(s.session().out, '', 'before setup: nothing');
  s.rdv(['setup', '--yes', '--marketplace', 'x/y']);
  const full = s.session().out;
  assert.match(full, /rederive is on for this project/); assert.match(full, /lock it first \(skill rederive:lock\)/); assert.match(full, /skill rederive:greenfield-quorum/); assert.match(full, /record the new behavior too/); assert.match(full, /including the cases you are about to change/); assert.match(full, /record it with their own words as the reason/); assert.match(full, /Do not ask permission for what they already asked for/); assert.match(full, /not explained by their request, record nothing/); assert.match(full, /what is locked, what is verified, and what is unchecked/);
  assert.match(full, /Project dictionary: empty/);
});

test('mode locks leaves out the verified-part rules; --here off silences one project and nothing else', () => {
  const s = sandbox(); s.rdv(['setup', '--yes', '--mode', 'locks', '--marketplace', 'x/y']);
  const locks = s.session().out; assert.match(locks, /skill rederive:lock/); assert.doesNotMatch(locks, /greenfield-quorum|sir-verify/);
  assert.equal(s.rdv(['setup', '--here', 'off']).code, 0); assert.equal(s.session().out, '');
  assert.equal(s.config().mode, 'locks', 'the global setting is untouched');
  assert.equal(s.rdv(['setup', '--here', 'sideways']).code, 2);
  assert.match(s.rdv(['setup', '--status']).out, /This project says: off/);
  assert.equal(s.rdv(['setup', '--here', 'vibe']).code, 0); const v = s.session().out;
  assert.match(v, /in vibe mode/); assert.match(v, /rdv lock <file> <function> --rules <rules\.txt> --inputs <inputs\.json>\. It is now a DRAFT/); assert.match(v, /A DRAFT is not verified/); assert.match(v, /change its rules file first/); assert.match(v, /Keep every function to one of three shapes/); assert.doesNotMatch(v, /greenfield-quorum/);
});

test('an older rdv first on PATH: the session is told the exact command that works here, never one that does not', () => {
  const s = sandbox(); s.rdv(['setup', '--yes', '--marketplace', 'x/y']);
  assert.match(s.session().out, /There is no `rdv` on this machine's PATH\. In this session.*run this instead:\n {4}node .*rdv\.mts/s);
  const bin = mkdtempSync(join(tmpdir(), 'rdv-setup-old-')); writeFileSync(join(bin, 'rdv'), '#!/bin/sh\necho "usage: rdv <check|vis|audit|resynth> <pkgdir>"\n'); chmodSync(join(bin, 'rdv'), 0o755);
  const r = spawnSync(process.execPath, [...process.execArgv, RDV, 'lock-hook'], { cwd: s.proj, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: s.proj }), env: { ...process.env, REDERIVE_HOME: s.home, PATH: `${bin}:/usr/bin:/bin` } });
  assert.match(r.stdout, /is an older version without these commands/); assert.match(r.stdout, /run this instead:/);
});
