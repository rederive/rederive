// Tests for `rdv config` (cli/locks/settings.mjs and the words under cli/words/config/): reading the two settings files, which value is
// in force and where it comes from, the refusals, set / unset / preset, and the settings other commands follow.
// Each test drives the real CLI in a throwaway project with its own home, so this machine's ~/.rederive is never read or written.
// Run: npx tsx --test cli/locks-config.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
const PLUGIN_AGENTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'rederive', 'agents');
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { project, RDV, inputs, MANY, GOOD_A, GOOD_B, RULES, auditClean } from './locks.test.helpers.mts';

const HERE = dirname(fileURLToPath(import.meta.url));
// a project and a home of its own: what one test writes to the file for every project, no other test reads
const place = (config: string | null, global: string | null = null) => {
  const dir = project(config === null ? { 'README.md': 'x\n' } : { '.rederive/config.json': config }); const home = mkdtempSync(join(tmpdir(), 'rdv-config-home-'));
  if (global !== null) writeFileSync(join(home, 'config.json'), global);
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, 'config', ...args, '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 60_000, env: { ...process.env, REDERIVE_HOME: home } }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr }; };
  const file = () => JSON.parse(readFileSync(join(dir, '.rederive/config.json'), 'utf8')); const globalFile = () => JSON.parse(readFileSync(join(home, 'config.json'), 'utf8'));
  return { dir, home, run, file, globalFile };
};
const line = (out: string, key: string) => out.split('\n').find((l) => l.startsWith(`  ${key} `)) ?? '';

test('rdv config shows every setting with its value, where the value comes from and what it does', () => {
  const p = place(null); const r = p.run(); assert.equal(r.code, 0, r.all);
  for (const key of ['mode', 'composition.decisions', 'effort.smallUpTo', 'effort.small.builders', 'effort.small.adversaries', 'effort.small.readers', 'effort.small.askers', 'effort.full.builders', 'effort.full.adversaries', 'effort.full.readers', 'effort.full.askers', 'harden.ask', 'harden.attack', 'harden.audit', 'harden.settle', 'harden.strength', 'declare.by'])
    assert.notEqual(line(r.out, key), '', `${key} is shown`);
  assert.match(line(r.out, 'effort.full.builders'), /^ {2}effort\.full\.builders {5}3 {8}default {6}Independent builders for any other word\.$/);
  assert.match(line(r.out, 'declare.by'), /person +default +Who may declare a word working as expected/);
  assert.match(line(r.out, 'harden.ask'), /on +from effort/, 'asking first is worked out from the askers numbers, which stay the one place it is set');
  assert.match(r.out, /project file: .*\.rederive\/config\.json \(not there, or not JSON\)/); assert.doesNotMatch(r.out, /not used/);
});

test('the project\'s file wins over the file for every project, and each value says which it came from', () => {
  const p = place('{ "mode": "vibe", "effort": { "small": { "builders": 4 } } }\n', '{ "mode": "full", "effort": { "small": { "builders": 5, "readers": 3 }, "smallUpTo": 4 }, "harden": { "strength": false } }\n');
  const r = p.run(); assert.equal(r.code, 0, r.all);
  assert.match(line(r.out, 'mode'), /vibe +project file/); assert.match(line(r.out, 'effort.small.builders'), /4 +project file/);
  assert.match(line(r.out, 'effort.small.readers'), /3 +global file/); assert.match(line(r.out, 'effort.smallUpTo'), /4 +global file/); assert.match(line(r.out, 'harden.strength'), /off +global file/);
  assert.equal(p.run('get', 'effort.small.readers').out, '3\n'); assert.equal(p.run('get', 'mode').out, 'vibe\n'); assert.equal(p.run('get', 'harden.audit').out, 'on\n');
});

test('a key the files hold that rdv does not know or cannot use is reported, and what another command keeps is not', () => {
  const p = place('{ "mode": "loud", "source": ["cli/"], "standsFor": { "a": ["b#c"] }, "effort": { "small": { "builders": 1, "askers": "two" } }, "harden": { "ask": false, "audit": "no" }, "zap": { "a": 1 }, "composition": { "decisions": 2 } }\n');
  const r = p.run(); assert.equal(r.code, 0, r.all); assert.match(r.out, /In the files, and not used:/);
  assert.match(r.out, /project file: mode is "loud", which cannot be used: it may be one of: full, vibe, locks, off\. It is ignored\./);
  assert.match(r.out, /project file: effort\.small\.builders is 1, which cannot be used: it may be a whole number from 2 to 9\. It is ignored\./);
  assert.match(r.out, /project file: effort\.small\.askers is "two", which cannot be used/); assert.match(r.out, /project file: harden\.audit is "no", which cannot be used: it may be on or off/);
  assert.match(r.out, /project file: harden\.ask is not read from a file\. It is shorthand/); assert.match(r.out, /project file: zap\.a is not a setting rdv knows\. It is ignored\./);
  assert.doesNotMatch(r.out, /source|standsFor|composition\.decisions is/); assert.match(line(r.out, 'composition.decisions'), /2 +project file/);
  assert.match(line(r.out, 'mode'), /off +default/, 'a value that cannot be used is not in force'); assert.match(line(r.out, 'effort.small.builders'), /2 +default/);
});

test('a key that is no setting, a value of the wrong kind and a number out of range are each refused in a sentence naming the key and what it may be', () => {
  const p = place('{ "mode": "vibe" }\n'); const before = readFileSync(join(p.dir, '.rederive/config.json'), 'utf8');
  const cases: [string[], RegExp][] = [
    [['set', 'effort.tiny.askers', '1'], /rdv config: there is no setting called effort\.tiny\.askers\. To see every setting: rdv config/],
    [['set', 'effort.small.builders', '1'], /rdv config: effort\.small\.builders may be a whole number from 2 to 9; "1" is not\./],
    [['set', 'effort.small.builders', '10'], /may be a whole number from 2 to 9; "10" is not/], [['set', 'effort.small.askers', 'two'], /may be a whole number from 0 to 9; "two" is not/],
    [['set', 'effort.small.askers', '1.0'], /"1\.0" is not/], [['set', 'effort.smallUpTo', '-2'], /may be a whole number from -1 to 1000000; "-2" is not/],
    [['set', 'harden.attack', 'false'], /rdv config: harden\.attack may be on or off; "false" is not\./], [['set', 'mode', 'fast'], /rdv config: mode may be one of: full, vibe, locks, off; "fast" is not\./],
    [['set', 'declare.by', 'me'], /declare\.by may be one of: person, agent; "me" is not/], [['get', 'nope'], /there is no setting called nope/], [['unset', 'nope'], /there is no setting called nope/],
    [['preset', 'turbo'], /rdv config: there is no preset called turbo\. The presets are: fast, balanced, full\./], [['set', 'mode'], /^usage: rdv config/], [['frobnicate'], /^usage: rdv config/],
  ];
  for (const [args, said] of cases) { const r = p.run(...args); assert.equal(r.code, 2, `${args.join(' ')}: ${r.all}`); assert.match(r.err, said); }
  assert.equal(readFileSync(join(p.dir, '.rederive/config.json'), 'utf8'), before, 'a refusal writes nothing');
  assert.equal(p.run('set', 'effort.smallUpTo', '-1').code, 0, 'the lowest value a key may hold is allowed'); assert.equal(p.run('set', 'effort.small.builders', '9').code, 0);
});

test('set writes one key to the project\'s file and keeps everything else in it; --global writes the file for every project; unset goes back', () => {
  const p = place('{ "mode": "vibe", "source": ["src/"], "effort": { "small": { "readers": 2 } } }\n', '{ "rdv": { "path": "/x" } }\n');
  const s = p.run('set', 'effort.small.builders', '4'); assert.equal(s.code, 0, s.all); assert.match(s.out, /Written to .*\.rederive\/config\.json:\n {2}effort\.small\.builders: 2 -> 4\n/);
  assert.deepEqual(p.file(), { mode: 'vibe', source: ['src/'], effort: { small: { readers: 2, builders: 4 } } });
  assert.match(p.run('set', 'effort.small.builders', '4').out, /effort\.small\.builders: 4 \(as it was\)/);
  assert.equal(p.run('set', 'harden.strength', 'off').code, 0); assert.equal(p.file().harden.strength, false, 'a switch is kept as true or false'); assert.equal(p.run('set', 'mode', 'locks').code, 0); assert.equal(p.file().mode, 'locks');
  const g = p.run('set', 'effort.small.builders', '6', '--global'); assert.equal(g.code, 0, g.all); assert.deepEqual(p.globalFile(), { rdv: { path: '/x' }, effort: { small: { builders: 6 } } });
  assert.match(g.out, /effort\.small\.builders: 4 \(as it was\) {3}\(this project's own file says 4, and it wins\)/, 'a value written for every project that this project overrides is said to be overridden');
  const u = p.run('unset', 'effort.small.builders'); assert.equal(u.code, 0, u.all); assert.match(u.out, /Taken out of .*:\n {2}effort\.small\.builders: 4 -> 6\n/); assert.deepEqual(p.file().effort, { small: { readers: 2 } });
  assert.match(p.run('unset', 'effort.small.builders').out, /does not set effort\.small\.builders: nothing to take out\. In force: effort\.small\.builders 6/);
  assert.equal(p.run('unset', 'effort.small.readers').code, 0); assert.equal('effort' in p.file(), false, 'a map left empty is not kept');
});

test('harden.ask is shorthand for the askers numbers: it writes them, is worked out from them, and has no place of its own in a file', () => {
  const p = place('{ "mode": "full" }\n'); assert.equal(p.run('get', 'harden.ask').out, 'on\n');
  const off = p.run('set', 'harden.ask', 'off'); assert.equal(off.code, 0, off.all); assert.match(off.out, /effort\.small\.askers: 0 \(as it was\)\n {2}effort\.full\.askers: 1 -> 0\n/);
  assert.deepEqual(p.file(), { mode: 'full', effort: { small: { askers: 0 }, full: { askers: 0 } } }); assert.equal(p.run('get', 'harden.ask').out, 'off\n');
  assert.equal(p.run('set', 'effort.small.askers', '2').code, 0); assert.equal(p.run('get', 'harden.ask').out, 'on\n', 'any askers at all is on');
  assert.equal(p.run('unset', 'harden.ask').code, 0); assert.equal('effort' in p.file(), false); assert.equal(p.run('get', 'harden.ask').out, 'on\n');
});

test('a preset writes its keys and prints what changed; no preset touches who may declare a word; full puts everything back', () => {
  const p = place('{ "mode": "full", "effort": { "full": { "builders": 4 } } }\n');
  const f = p.run('preset', 'fast'); assert.equal(f.code, 0, f.all); assert.match(f.out, /^Preset fast\.\nWritten to /);
  for (const said of [/effort\.full\.askers: 1 -> 0/, /harden\.attack: on -> off/, /harden\.audit: on -> off/, /harden\.settle: on \(as it was\)/, /harden\.strength: on -> off/, /effort\.smallUpTo: 2 -> 1000000/]) assert.match(f.out, said);
  assert.doesNotMatch(f.out, /declare\.by|WARNING/, 'a preset chosen for speed does not let the coding agent attest');
  assert.doesNotMatch(f.out, /no command acts on it/, 'every switch a preset writes is followed');
  assert.deepEqual(p.file(), { mode: 'full', effort: { full: { builders: 4, askers: 0 }, small: { askers: 0 }, smallUpTo: 1000000 }, harden: { attack: false, audit: false, settle: true, strength: false } });
  const b = p.run('preset', 'balanced'); assert.equal(b.code, 0, b.all); assert.match(b.out, /harden\.attack: off -> on/); assert.match(b.out, /effort\.smallUpTo: 1000000 -> 6/); assert.doesNotMatch(b.out, /declare\.by|WARNING/);
  assert.equal(p.run('set', 'declare.by', 'agent').code, 0);
  const full = p.run('preset', 'full'); assert.equal(full.code, 0, full.all); assert.match(full.out, /effort\.full\.askers: 0 -> 1/); assert.match(full.out, /effort\.smallUpTo: 6 -> 2/);
  assert.equal(p.run('get', 'declare.by').out, 'agent\n', 'nor does a preset take back what a person chose');
  const shown = p.run().out; for (const key of ['harden.ask', 'harden.attack', 'harden.audit', 'harden.settle', 'harden.strength']) assert.match(line(shown, key), / on /);
  assert.equal(p.file().effort.full.builders, 4, 'a preset leaves alone what it does not name');
});

// a word built twice, attacked cleanly and read back: a CANDIDATE, in a project with its own home
const candidate = () => { const p = place('{ "mode": "vibe" }\n'); writeFileSync(join(p.dir, 'rules.txt'), RULES); mkdirSync(join(p.dir, 'src')); writeFileSync(join(p.dir, 'src/shippingCost.mjs'), GOOD_A); const unit = join(p.dir, '.rederive/units/shipping_cost');
  const rdv = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, ...args, '--root', p.dir], { cwd: p.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: p.home } }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr }; };
  assert.equal(rdv('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(p.dir, 'in.json', MANY)).code, 0);
  const build = () => { assert.equal(rdv('build', 'shippingCost', '--n', '2', '--loose').code, 0); writeFileSync(join(unit, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(unit, 'build/room-2/emit.mjs'), GOOD_B); const g = rdv('build', 'shippingCost', '--grade'); assert.equal(g.code, 0, g.all); };
  build(); assert.equal(rdv('challenge', 'shippingCost').code, 0); writeFileSync(join(unit, 'challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 30 }, (_, i) => [4990 + i, i % 2 ? 'US' : 'CA']))); writeFileSync(join(unit, 'challenge/room-1/questions.txt'), '');
  assert.equal(rdv('challenge', 'shippingCost', '--grade').code, 0); auditClean(p.dir); assert.match(rdv('show', 'shippingCost').out, /^CANDIDATE {2}shippingCost/m);
  return { ...p, rdv, unit, build, lock: () => JSON.parse(readFileSync(join(unit, 'lock.json'), 'utf8')) }; };
const ATT = 'ATTESTED by the coding agent, no person has declared it';

test('rdv attest is refused where only a person declares, without a note, and for a word that has not earned it; nothing is recorded', () => {
  const p = candidate(); const before = readFileSync(join(p.unit, 'lock.json'), 'utf8');
  const no = p.rdv('attest', 'shippingCost', '--note', 'it works'); assert.equal(no.code, 2);
  assert.equal(no.err, 'rdv attest: in this project only a person declares a word working as expected (declare.by is person). Nothing was recorded. A person declares shippingCost with rdv accept; a person who wants the coding agent to attest words instead chooses that with rdv config set declare.by agent.\n');
  assert.match(p.rdv('attest').err, /^usage: rdv attest <name> --note "<why>"/); assert.match(p.rdv('attest', 'nope', '--note', 'x').err, /nothing called nope is held here/);
  assert.equal(p.run('set', 'declare.by', 'agent').code, 0);
  const bare = p.rdv('attest', 'shippingCost'); assert.equal(bare.code, 2); assert.match(bare.err, /^rdv attest: say why the coding agent attests shippingCost: rdv attest shippingCost --note "<why>"\. Nothing was recorded\./);
  assert.equal(readFileSync(join(p.unit, 'lock.json'), 'utf8'), before, 'nothing is recorded by a refusal');
  writeFileSync(join(p.dir, 'src/plain.mjs'), 'export function plain(n) { return n * 2; }\n'); assert.equal(p.rdv('lock', 'src/plain.mjs', 'plain', '--inputs', inputs(p.dir, 'p.json', [[1], [2], [3], [4], [5], [6]])).code, 0);
  const locked = p.rdv('attest', 'plain', '--note', 'x'); assert.equal(locked.code, 2); assert.match(locked.err, /^rdv attest: plain stands as LOCKED, so it cannot be attested\. Only a word that could be put to a person \(a candidate or a verified word\) can be\./);
});

test('an attested word stands as ATTESTED by the coding agent everywhere a standing is shown, meets candidate and attested and never accepted, still goes to the person, and a person\'s accept or a rebuild ends it', () => {
  const p = candidate(); assert.equal(p.run('set', 'declare.by', 'agent').code, 0);
  const a = p.rdv('attest', 'shippingCost', '--note', 'the builds agree and the audit is clean'); assert.equal(a.code, 0, a.all);
  assert.match(a.out, /^shippingCost: attested by the coding agent: "the builds agree and the audit is clean"\. No person has declared it working as expected/);
  assert.deepEqual(Object.keys(p.lock().attested ?? p.lock().extra?.attested ?? {}).sort(), ['at', 'note']);
  const show = p.rdv('show', 'shippingCost').out; assert.match(show, /^ATTESTED by the coding agent {2}shippingCost {3}src\/shippingCost\.mjs$/m); assert.match(show, /^ {2}NOT VERIFIED\./m);
  assert.match(show, /^ {2}Attested by the coding agent on \d{4}-\d\d-\d\d: "the builds agree and the audit is clean"\. No person has declared it working as expected: it is not accepted, and it does not meet --require accepted\. A person declares it: rdv accept shippingCost --by <name>$/m);
  assert.doesNotMatch(show, /^(ACCEPTED|VERIFIED|CANDIDATE) /m);
  // every place a standing is printed says who attested it
  const printed = [p.rdv('status').out, spawnSync(process.execPath, [RDV], { cwd: p.dir, encoding: 'utf8', env: { ...process.env, REDERIVE_HOME: p.home } }).stdout, p.rdv('show').out, readFileSync(join(p.dir, '.rederive/DICTIONARY.md'), 'utf8')];
  for (const [k, text] of printed.entries()) { assert.match(text, /attested by the coding agent/i, `printed ${k}: ${text.slice(0, 300)}`); assert.match(text, /attested by the coding agent/i); for (const l of text.split('\n').filter((x) => /attested/i.test(x))) assert.match(l, /by the coding agent/i, l); assert.doesNotMatch(text, /shippingCost.*\baccepted\b/); }
  assert.doesNotMatch(p.rdv('locks').out, /accepted|verified/i, 'rdv locks prints no standing');
  const st = p.rdv('status').out; assert.match(st, /^ {2}ok {4}shippingCost {2}attested by the coding agent +\d+ answers/m); assert.match(st, /^ {2}Attested by the coding agent, no person has declared it: +1 attested by the coding agent$/m);
  assert.equal(p.rdv('status', '--require', 'attested').code, 0); assert.equal(p.rdv('status', '--require', 'candidate').code, 0);
  const req = p.rdv('status', '--require', 'accepted'); assert.equal(req.code, 1); assert.match(req.out, /NOT READY: 1 of 1 below "accepted"/); assert.match(req.out, /^ {2}shippingCost +attested by the coding agent/m);
  const page = p.rdv('accept', '--page'); assert.equal(page.code, 0, page.all); const html = readFileSync(join(p.dir, '.rederive/review/accept.html'), 'utf8');
  assert.match(html, /shippingCost/); assert.match(html, /attested by the coding agent/i, 'an attested word still goes to the person, and the page says the agent attested it');
  const acc = p.rdv('accept', 'shippingCost', '--by', 'Lane'); assert.equal(acc.code, 0, acc.all); assert.match(acc.out, /^ACCEPTED {2}shippingCost/m); assert.match(acc.out, /\(it stood as attested by the coding agent, no person has declared it\)/);
  assert.equal(p.lock().attested ?? p.lock().extra?.attested, undefined, 'a person\'s accept replaces the attestation');
});

test('a rebuild clears an attestation', () => {
  const p = candidate(); assert.equal(p.run('set', 'declare.by', 'agent').code, 0); assert.equal(p.rdv('attest', 'shippingCost', '--note', 'ok').code, 0);
  p.build(); assert.equal(p.lock().attested ?? p.lock().extra?.attested, undefined); assert.doesNotMatch(p.rdv('show', 'shippingCost').out, /ATTESTED/);
});

test('every setting is followed now: nothing is shown or said as NOT FOLLOWED YET', () => {
  const p = place('{ "mode": "full" }\n'); const shown = p.run().out; assert.doesNotMatch(shown, /NOT FOLLOWED/);
  for (const [key, value] of [['harden.attack', 'off'], ['harden.audit', 'off'], ['harden.settle', 'off'], ['declare.by', 'agent']]) assert.doesNotMatch(p.run('set', key, value).out, /no command acts on it/);
  const d = p.run('set', 'declare.by', 'agent'); assert.match(d.out, /^WARNING declare\.by is agent: .* It may then record that with rdv attest, and the word stands as "ATTESTED by the coding agent, no person has declared it"\./m); assert.doesNotMatch(p.run('set', 'declare.by', 'person').out, /WARNING/);
});

test('rdv harden staffs a word from the settings in force: the file for every project counts, and the project\'s own file wins key by key', () => {
  const made = (config: string, global: string) => { const p = place(config, global); writeFileSync(join(p.dir, 'rules.txt'), RULES); mkdirSync(join(p.dir, 'src')); writeFileSync(join(p.dir, 'src/shippingCost.mjs'), GOOD_A);
    const run = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, ...args, '--root', p.dir], { cwd: p.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: p.home } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
    const l = run('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(p.dir, 'in.json', MANY)); assert.equal(l.code, 0, l.all); return { ...p, rdv: run }; };
  const a = made('{ "mode": "vibe", "effort": { "small": { "readers": 3 } } }\n', '{ "effort": { "small": { "builders": 4, "readers": 2 } } }\n');
  assert.match(a.rdv('harden', 'shippingCost', '--loose').out, /Staffed with 4 builders, 1 adversary and 3 readers/);
  const b = made('{ "mode": "vibe", "effort": { "small": { "builders": 1 } } }\n', '{}\n');
  assert.match(b.rdv('harden', 'shippingCost', '--loose').out, /Staffed with 2 builders, 1 adversary and 1 reader /, 'a whole number the key may not hold is not used, as rdv config says');
  const c = made('{ "mode": "vibe" }\n', '{}\n'); assert.equal(c.run('preset', 'balanced').code, 0); assert.equal(c.run('set', 'effort.smallUpTo', '-1').code, 0);
  const h = c.rdv('harden', 'shippingCost', '--loose'); assert.match(h.out, /Staffed with 3 builders, 2 adversaries and 2 readers/); assert.doesNotMatch(h.out, /asker/, 'with asking first off, nobody asks, whatever the size of the word');
});

test('with the adversarial pass and the audit turned off, rdv harden skips them honestly, says so, and the word stops at PENDING', () => {
  const p = place('{ "mode": "vibe", "harden": { "attack": false, "audit": false, "settle": false } }\n'); writeFileSync(join(p.dir, 'rules.txt'), RULES); mkdirSync(join(p.dir, 'src')); writeFileSync(join(p.dir, 'src/shippingCost.mjs'), GOOD_A); const unit = join(p.dir, '.rederive/units/shipping_cost');
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, ...args, '--root', p.dir], { cwd: p.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: p.home } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
  assert.equal(run('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(p.dir, 'in.json', MANY)).code, 0);
  const h = run('harden', 'shippingCost', '--loose'); const said = h.out.split('\n');
  assert.equal(said[0], "Note: harden.attack is off in this project's settings (rdv config): rdv harden skips the adversarial pass, so a word it hardens stops at PENDING, which is not verified.");
  assert.equal(said[1], "Note: harden.audit is off in this project's settings (rdv config): rdv harden skips the audit, so a word it hardens stops at PENDING, which is not verified.");
  assert.equal(said[2], "Note: harden.settle is off in this project's settings (rdv config): rdv harden skips the settler, so the points raised are the coding agent's to answer (rdv questions).");
  assert.match(h.out, /^ {2}builder 1: /m); assert.doesNotMatch(h.out, /adversary \d|reader \d/); assert.match(h.out, /Staffed with 2 builders \(\.rederive/); assert.ok(!existsSync(join(unit, 'challenge')) && !existsSync(join(unit, 'audit')), 'nothing is staged for a step turned off');
  writeFileSync(join(unit, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(unit, 'build/room-2/emit.mjs'), GOOD_B);
  const g = run('harden', 'shippingCost'); assert.equal(g.code, 0, g.all); assert.doesNotMatch(g.all, /^ {2}(differ|adversary \d|settler):/m); assert.match(g.out, /^PENDING {2}shippingCost/m);
  const done = run('harden', 'shippingCost'); assert.equal(done.code, 0, done.all); assert.match(done.out, /^PENDING {2}shippingCost/m, 'without an attack and an audit it is never a candidate');
  assert.equal(JSON.parse(readFileSync(join(unit, 'harden.json'), 'utf8')).stage, 'done');
  const q = place('{ "mode": "vibe", "harden": { "attack": false } }\n'); writeFileSync(join(q.dir, 'rules.txt'), RULES); mkdirSync(join(q.dir, 'src')); writeFileSync(join(q.dir, 'src/shippingCost.mjs'), GOOD_A);
  const run2 = (...args: string[]) => spawnSync(process.execPath, [RDV, ...args, '--root', q.dir], { cwd: q.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: q.home } }).stdout;
  run2('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(q.dir, 'in.json', MANY)); const h2 = run2('harden', 'shippingCost', '--loose');
  assert.match(h2, /^ {2}reader 1: /m); assert.doesNotMatch(h2, /adversary \d/); assert.match(h2, /Staffed with 2 builders and 1 reader \(/); assert.doesNotMatch(h2, /harden\.audit is off/);
  const r = place('{ "mode": "vibe" }\n'); writeFileSync(join(r.dir, 'rules.txt'), RULES); mkdirSync(join(r.dir, 'src')); writeFileSync(join(r.dir, 'src/shippingCost.mjs'), GOOD_A);
  const run3 = (...args: string[]) => spawnSync(process.execPath, [RDV, ...args, '--root', r.dir], { cwd: r.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: r.home } }).stdout;
  run3('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(r.dir, 'in.json', MANY)); const h3 = run3('harden', 'shippingCost', '--loose');
  assert.doesNotMatch(h3, /^Note: harden\./m, 'with every step on, nothing is said'); assert.match(h3, /Staffed with 2 builders, 1 adversary and 1 reader /);
});

const ROLES = ['builder', 'composer', 'adversary', 'reader', 'asker', 'differ', 'settler', 'porter'];
const front = (text: string) => { const l = text.split('\n'); return l.slice(1, l.indexOf('---', 1)); };
const body = (text: string) => { const l = text.split('\n'); return l.slice(l.indexOf('---', 1)).join('\n'); };

test('an agent setting is validated: a model it may not be, a role rdv does not name, --global for a model, and a type whose definition is not there are refused', () => {
  const p = place('{ "mode": "vibe" }\n'); const before = readFileSync(join(p.dir, '.rederive/config.json'), 'utf8');
  const cases: [string[], RegExp][] = [
    [['set', 'agents.builder.model', 'gpt-4'], /rdv config: agents\.builder\.model may be one of: sonnet, opus, haiku, fable, inherit; "gpt-4" is not\./],
    [['set', 'agents.builder.model', 'claude-opus-5-5'], /may be one of: sonnet, opus, haiku, fable, inherit/], [['set', 'agents.wizard.model', 'opus'], /there is no setting called agents\.wizard\.model/],
    [['set', 'agents.builder.type', 'rederive:sir-reemitter'], /agents\.builder\.type may be one of: rederive:sir-reemitter-cr, rdv-builder; "rederive:sir-reemitter" is not/],
    [['set', 'agents.builder.type', 'rdv-builder'], /^rdv config: agents\.builder\.type may be rdv-builder only once \.claude\/agents\/rdv-builder\.md is there\. To make it: rdv config set agents\.builder\.model <model>/],
    [['set', 'agents.all.model', 'haiku', '--global'], /^rdv config: agents\.all\.model is written into this project's \.claude\/agents, never for every project: leave out --global\./],
  ];
  for (const [args, said] of cases) { const r = p.run(...args); assert.equal(r.code, 2, `${args.join(' ')}: ${r.all}`); assert.match(r.err, said); }
  assert.equal(readFileSync(join(p.dir, '.rederive/config.json'), 'utf8'), before, 'a refusal writes nothing'); assert.ok(!existsSync(join(p.dir, '.claude')), 'nor any definition');
  assert.match(line(p.run().out, 'agents.builder.type'), /rederive:sir-reemitter-cr default/); assert.match(line(p.run().out, 'agents.builder.model'), /sonnet +agent file/, 'the model in force is read from the plugin\'s definition');
  assert.match(line(p.run().out, 'agents.composer.type'), /rederive:sir-composer default/);
});

test('giving a role a model writes the project\'s own copy of the plugin\'s definition, with the same tools line byte for byte and the same text, and starts the role as it', () => {
  const p = place('{ "mode": "vibe" }\n'); const plugin = readFileSync(join(PLUGIN_AGENTS, 'sir-reemitter-cr.md'), 'utf8');
  const r = p.run('set', 'agents.builder.model', 'haiku'); assert.equal(r.code, 0, r.all); assert.match(r.out, /agents\.builder\.model: sonnet -> haiku   \(copied from .*sir-reemitter-cr\.md, tools Read, Write: \.claude\/agents\/rdv-builder\.md\)/);
  const copy = readFileSync(join(p.dir, '.claude/agents/rdv-builder.md'), 'utf8');
  assert.equal(front(copy).find((l) => l.startsWith('tools:')), front(plugin).find((l) => l.startsWith('tools:')), 'the tools line is the plugin\'s, byte for byte: a builder still cannot open the original');
  assert.equal(front(copy).find((l) => l.startsWith('tools:')), 'tools: Read, Write'); assert.equal(body(copy), body(plugin), 'the text below the front matter is the plugin\'s');
  assert.deepEqual(front(copy).filter((l) => /^(name|model):/.test(l)), ['name: rdv-builder', 'model: haiku']);
  assert.deepEqual(front(copy).filter((l) => !/^(name|model):/.test(l)), front(plugin).filter((l) => !/^(name|model):/.test(l)), 'every other line of the front matter is kept');
  assert.equal(p.file().agents.builder.type, 'rdv-builder'); assert.equal(p.run('get', 'agents.builder.model').out, 'haiku\n'); assert.equal(p.run('get', 'agents.builder.type').out, 'rdv-builder\n');
  assert.equal(readFileSync(join(PLUGIN_AGENTS, 'sir-reemitter-cr.md'), 'utf8'), plugin, 'the plugin\'s definition is never written');
  const again = p.run('set', 'agents.builder.model', 'opus'); assert.match(again.out, /agents\.builder\.model: haiku -> opus   \(its model line changed/); assert.equal(readFileSync(join(p.dir, '.claude/agents/rdv-builder.md'), 'utf8'), copy.replace('model: haiku', 'model: opus'));
  const u = p.run('unset', 'agents.builder.model'); assert.equal(u.code, 0, u.all); assert.equal('agents' in p.file(), false); assert.equal(p.run('get', 'agents.builder.model').out, 'sonnet\n', 'back to the plugin\'s');
  assert.ok(existsSync(join(p.dir, '.claude/agents/rdv-builder.md')), 'the project\'s own file is left as it is'); assert.equal(p.run('set', 'agents.builder.type', 'rdv-builder').code, 0, 'and can be pointed at again');
});

test('agents.all.model gives every role its own definition with that model; a composer\'s copy is the composer\'s; rdv config agents shows each', () => {
  const p = place('{ "mode": "vibe" }\n'); assert.equal(p.run('get', 'agents.all.model').out, 'sonnet\n');
  const r = p.run('set', 'agents.all.model', 'haiku'); assert.equal(r.code, 0, r.all);
  for (const role of ROLES) { const t = readFileSync(join(p.dir, `.claude/agents/rdv-${role}.md`), 'utf8'); assert.ok(front(t).includes(`name: rdv-${role}`) && front(t).includes('model: haiku'), role); assert.equal(p.file().agents[role].type, `rdv-${role}`); }
  assert.equal(body(readFileSync(join(p.dir, '.claude/agents/rdv-composer.md'), 'utf8')), body(readFileSync(join(PLUGIN_AGENTS, 'sir-composer.md'), 'utf8')));
  assert.equal(p.run('get', 'agents.all.model').out, 'haiku\n'); assert.equal(p.run('set', 'agents.reader.model', 'opus').code, 0); assert.equal(p.run('get', 'agents.all.model').out, 'mixed\n');
  const a = p.run('agents'); assert.equal(a.code, 0, a.all); assert.match(a.out, /^ {2}reader {5}rdv-reader \(project file\) {3}.*rdv-reader\.md {3}model opus {3}tools Read, Write {3}small 1 \/ full 2$/m); assert.match(a.out, /^ {2}differ {5}rdv-differ \(project file\) .* model haiku .* small - \/ full -$/m);
});

test('the type a role is started as: the project\'s file wins over the one for every project, a definition that is not there is said, and a model key in a file is reported as shorthand', () => {
  const p = place('{ "mode": "vibe", "agents": { "builder": { "model": "opus" } } }\n', '{ "agents": { "reader": { "type": "rdv-reader" }, "asker": { "type": "rdv-asker" } } }\n');
  mkdirSync(join(p.dir, '.claude/agents'), { recursive: true }); writeFileSync(join(p.dir, '.claude/agents/rdv-reader.md'), '---\nname: rdv-reader\ntools: Read, Write\nmodel: fable\n---\nread\n');
  const r = p.run(); assert.match(line(r.out, 'agents.reader.type'), /rdv-reader global file/); assert.match(line(r.out, 'agents.reader.model'), /fable +agent file/); assert.match(line(r.out, 'agents.asker.model'), /missing +agent file/);
  assert.match(r.out, /project file: agents\.builder\.model is not read from a file\. It is shorthand: rdv config set agents\.builder\.model <value> writes what it stands for\./); assert.match(line(r.out, 'agents.builder.model'), /sonnet +agent file/);
  assert.match(p.run('agents').out, /^ {2}asker .*rdv-asker\.md {3}NOT THERE: an agent started by this name will not be found/m);
  assert.equal(p.run('set', 'agents.reader.type', 'rederive:sir-reemitter-cr').code, 0); assert.match(line(p.run().out, 'agents.reader.type'), /rederive:sir-reemitter-cr project file/);
});

test('where the project names its own agent for a role, rdv harden, rdv build and rdv audit name it on the lines that start that role, and the session brief says so', () => {
  const made = () => { const p = place('{ "mode": "vibe" }\n'); writeFileSync(join(p.dir, 'rules.txt'), RULES); mkdirSync(join(p.dir, 'src')); writeFileSync(join(p.dir, 'src/shippingCost.mjs'), GOOD_A);
    const rdv = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, ...args, '--root', p.dir], { cwd: p.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: p.home }, input: args[0] === 'lock-hook' ? JSON.stringify({ hook_event_name: 'SessionStart', cwd: p.dir }) : undefined }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
    assert.equal(rdv('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(p.dir, 'in.json', MANY)).code, 0); return { ...p, rdv }; };
  const plain = made(); const h0 = plain.rdv('harden', 'shippingCost', '--loose').out; assert.doesNotMatch(h0, /start as|rdv config agents/, 'nothing set, nothing said'); assert.match(h0, /^ {2}builder 1: /m);
  assert.doesNotMatch(plain.rdv('lock-hook').out, /own agent definitions/);
  const p = made(); assert.equal(p.run('set', 'agents.builder.model', 'haiku').code, 0); assert.equal(p.run('set', 'agents.reader.model', 'opus').code, 0);
  const h = p.rdv('harden', 'shippingCost', '--loose').out;
  assert.match(h, /^shippingCost: start these \d+ agents now, all at once\. .*\(a role that can only read and write files, rederive:sir-reemitter-cr, or the agent named on its line\):$/m);
  assert.match(h, /^ {2}builder 1 \(start as rdv-builder\): \.rederive\/units\/shipping_cost\/build\/room-1\/BRIEF\.md$/m); assert.match(h, /^ {2}reader 1 \(start as rdv-reader\): /m); assert.match(h, /^ {2}adversary 1: /m, 'a role the project does not name is started as before');
  const brief = p.rdv('lock-hook').out; assert.match(brief, /When rdv names agents to start, start these roles as this project's own agent definitions \(rdv config\): builder as rdv-builder \(model haiku\), reader as rdv-reader \(model opus\)\. Do not pass a model of your own when you start them; the definition sets it\./);
  const a = p.rdv('audit', 'shippingCost', '--n', '1').out; assert.match(a, /This project starts every reader as rdv-reader \(agents\.reader\.type; rdv config shows it\): start each one named above as rdv-reader, not as the agent named there\./);
  assert.doesNotMatch(plain.rdv('audit', 'shippingCost', '--n', '1').out, /This project starts every/);
});

test('rdv config agents is in the slash command: a menu with an Agents submenu that edits definitions through rdv config set', () => {
  const md = readFileSync(join(HERE, '..', 'plugins', 'rederive', 'commands', 'config.md'), 'utf8');
  for (const item of ['Presets', 'Hardening steps', 'Agents', 'Who may declare', 'Everything']) assert.match(md, new RegExp(item));
  assert.match(md, /rdv config agents/); assert.match(md, /rdv config set agents\.<role>\.model/); assert.match(md, /agents\.all\.model/); assert.match(md, /never edit/i);
});

test('harden.strength off: recording a word does not measure its strength, and the receipt says it is not measured', () => {
  const p = place('{ "mode": "vibe", "harden": { "strength": false } }\n'); writeFileSync(join(p.dir, 'rules.txt'), RULES); mkdirSync(join(p.dir, 'src')); writeFileSync(join(p.dir, 'src/shippingCost.mjs'), GOOD_A);
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [RDV, ...args, '--root', p.dir], { cwd: p.dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: p.home } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
  const l = run('lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(p.dir, 'in.json', MANY)); assert.equal(l.code, 0, l.all);
  assert.match(run('status').out, /shippingCost .*strength not measured/);
  assert.equal(p.run('set', 'harden.strength', 'on').code, 0); assert.equal(run('lock', 'shippingCost', '--inputs', inputs(p.dir, 'more.json', [[123456, 'US']])).code, 0);
  assert.match(run('status').out, /shippingCost .*catches \d+\/\d+/);
});

test('the slash command for Claude Code runs rdv config, offers the presets first, and never lets the agent attest unless the person chose it', () => {
  const path = join(HERE, '..', 'plugins', 'rederive', 'commands', 'config.md'); assert.ok(existsSync(path)); const md = readFileSync(path, 'utf8');
  assert.match(md, /^---\ndescription: .+\n---\n/); assert.match(md, /Run `rdv config`/); assert.match(md, /^1\. \*\*Presets\*\*/m); for (const name of ['fast', 'balanced', 'full']) assert.match(md, new RegExp('`' + name + '`'));
  assert.match(md, /Never set `declare\.by` to `agent`[\s\S]*unless the person chose that in\s+this conversation/); assert.match(md, /rdv config set <key> <value>/); assert.match(md, /rdv config preset <name>/);
});
