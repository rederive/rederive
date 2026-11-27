// Tests for `rdv lock` and its companions (cli/locks/locks.mjs): record, check, relock, the refusals, the frozen clock,
// the date seam, in-place changes, inputs traced from a locked parent, strength, and the Claude Code hook.
// Each test drives the real CLI in a throwaway project, because the commands load the person's code, register module
// hooks and exit with a status: the behavior under test is the process, not a function.
// Run: npx tsx --test cli/locks.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, readdirSync, utimesSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';
import { RDV, project, NO_HOME, rdv, inputs, SHIP, lockShipping, MANY, GOOD_A, GOOD_B, RULES, SIR_RULES } from './locks.test.helpers.mts';
test('a rules file is a flavor of SIR: what it gives rolls up into the contract; what it lacks is contract debt that a build collects', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'loose.txt': RULES, 'rules.sir': SIR_RULES, });
  // loose first: it is a draft, and its receipt lists what the contract still lacks
  const d = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'loose.txt', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(d.code, 0, d.all);
  assert.match(d.out, /^DRAFT {2}shippingCost/m); assert.match(d.out, /Contract debt \(2\), to clear before it is hardened:\n {4}- the signature is untyped \(json\)[^\n]*\n {4}- no ENVELOPE line[^\n]*\n/); assert.doesNotMatch(d.out, /- it is anchored only to its own code/);
  assert.match(d.out, /Anchor: {2}its own contract only\. No spec, package or real answers from outside are named/, 'naming no outside source is a fact on the receipt, not a debt: new code often has none');
  assert.match(rdv(dir, ['status']).out, /Contract debt: 2 item\(s\) in 1 of the 1 word\(s\) with rules/);
  const refused = rdv(dir, ['build', 'shippingCost', '--n', '2']); assert.equal(refused.code, 1); assert.match(refused.all, /shippingCost's contract is not ready to be built from\. It has 2 item\(s\) of debt/); assert.match(refused.all, /add --loose/);
  // then firmed up, in the same file format: SIG with real types, ENVELOPE, PINNED, TABLE, INVARIANT, SCOPE
  const f = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']); assert.equal(f.code, 0, f.all);
  assert.match(f.out, /2 rule\(s\) written for shippingCost\. Its \d+ answers were recorded again under the new SIG/); assert.doesNotMatch(f.out, /Contract debt/);
  const sir = readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.sir'), 'utf8');
  assert.match(sir, /^SIG shipping_cost\(cents: f64, country: text\) -> i64$/m); assert.match(sir, /^ENVELOPE cents is any number and country any text; anything else is outside these rules\.$/m); assert.match(sir, /^DESCRIPTION What an order pays for shipping, in cents\.$/m);
  assert.match(sir, /^R2 Below FREE_FROM, the answer is the RATE for the country,\n {3}and the RATE for OTHER when the country is not in the table\.$/m, 'the author\'s wrapping is kept'); assert.match(sir, /^PINNED number FREE_FROM = 5000 CITED R1 — the 2025 rate card$/m);
  assert.match(sir, /^UNIT shipping_cost\nKIND FUNCTIONAL\n/); assert.match(sir, /^FIDELITY spec\nANCHOR docs\/rates\.md §2 "Shipping" — the 2025 rate card$/m, 'the authority the author named, not the code'); assert.match(sir, /^ORACLE value -> oracles\/shipping_cost\.json CANONICAL-SHA256 [0-9a-f]{64}$/m);
  assert.equal(readFileSync(join(dir, 'rules.sir'), 'utf8'), sir, 'one contract: the stamped text is written back to where the author keeps it');
  const js = readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.js.sir'), 'utf8');
  assert.match(js, /^UNIT shipping_cost\nLANG js\nPRIMARY-SHA256 [0-9a-f]{64}\nSIG export function shippingCost\(cents, country\)\nABI /); assert.match(js, /f64 = a number/); assert.match(js, /text = a string/);
  assert.match(sir, /^TABLE RATE by country \(matched exactly, case and all\)\n {2}US -> 500\n {2}OTHER -> 1500$/m); assert.match(sir, /^INVARIANT the answer is 0, 500 or 1500/m); assert.match(sir, /^SCOPE IN: R1-R2\./m);
  const show = rdv(dir, ['show', 'shippingCost']).out; assert.match(show, /Takes: {3}cents \(number\), country \(text\)/); assert.match(show, /Gives: {3}whole number/); assert.match(show, /Exact definitions:/); assert.match(show, /Should always hold:\n {4}the answer is 0, 500 or 1500/); assert.doesNotMatch(show, /Contract debt/);
  assert.match(rdv(dir, ['show']).out, /shippingCost\(cents: f64, country: text\) -> i64 {3}\[DRAFT, 2 rule\(s\)/, 'the declared types are what the dictionary shows');
  // the rules file is watched whole: changing a TABLE row is drift, like changing a rule
  writeFileSync(join(dir, 'rules.sir'), SIR_RULES.replace('OTHER -> 1500', 'OTHER -> 1600')); const drift = rdv(dir, ['status']); assert.equal(drift.code, 1); assert.match(drift.out, /its rules file rules\.sir no longer says what was recorded/);
  writeFileSync(join(dir, 'rules.sir'), SIR_RULES); assert.equal(rdv(dir, ['status']).code, 0);
  // with no debt it builds without --loose, and what the builders were unsure of comes back when it is graded
  const b = rdv(dir, ['build', 'shippingCost', '--n', '2']); assert.equal(b.code, 0, b.all);
  const prompt = readFileSync(join(dir, '.rederive/units/shipping_cost/build/prompt-1.txt'), 'utf8'); assert.match(prompt, /^TABLE RATE by country/m); assert.match(prompt, /^PINNED number FREE_FROM = 5000/m); assert.match(prompt, /also write .*room-1\/questions\.txt: one line for each point/);
  const room = (i: number) => join(dir, `.rederive/units/shipping_cost/build/room-${i}`);
  writeFileSync(join(room(1), 'emit.mjs'), GOOD_B); writeFileSync(join(room(2), 'emit.mjs'), GOOD_A); writeFileSync(join(room(2), 'questions.txt'), '- Is a country of "us" in lower case the US row or OTHER?\n\n- What does a negative amount pay?\n');
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all); assert.match(g.out, /^PENDING {2}shippingCost/m); assert.doesNotMatch(g.out, /--loose/);
  assert.match(g.out, /The builders were unsure about 2 point\(s\)\.[^\n]*\n {4}builder 2: Is a country of "us" in lower case the US row or OTHER\?\n {4}builder 2: What does a negative amount pay\?/); assert.match(g.out, /The builders were unsure about 2 point\(s\)\./);
  // what the builders were unsure of becomes points for the coding agent, and counts as debt until they are answered
  const after = rdv(dir, ['show', 'shippingCost']).out; assert.match(after, /2 point\(s\) raised by builders or adversaries are not answered yet\. They are the coding agent's to answer/); assert.match(after, /Points: {2}2 point\(s\) were raised by builders and adversaries: 0 settled by the contract, 0 put to the person, 2 open/);
  // one is answered by a line already there; the other needs a rule, which is added marked EARNED. Every earlier rule stands, so the build stands
  writeFileSync(join(dir, 'rules.sir'), readFileSync(join(dir, 'rules.sir'), 'utf8').replace('PINNED number', 'R3 A country is matched exactly as written, so "us" pays the OTHER rate. EARNED round-1 builder question on "us"\nPINNED number'));
  const settled = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']); assert.equal(settled.code, 0, settled.all); assert.match(settled.out, /Every earlier rule stands word for word and the new ones are marked EARNED, so its build and its adversarial passes still stand/); assert.match(settled.out, /^PENDING {2}shippingCost/m);
  writeFileSync(join(dir, 'a.json'), JSON.stringify([{ q: 1, by: 'R3', answer: 'R3, added for this, says lower case "us" is not the US row.' }, { q: 2, by: 'ENVELOPE', answer: 'The ENVELOPE takes any number, so a negative amount is covered and R2 applies.' }]));
  assert.equal(rdv(dir, ['settle', 'shippingCost', '--answers', 'a.json']).code, 0); assert.doesNotMatch(rdv(dir, ['show', 'shippingCost']).out, /not answered yet/);
  // a table row no recorded answer reaches is debt: every row of a table is verified by a vector
  writeFileSync(join(dir, 'rules.sir'), readFileSync(join(dir, 'rules.sir'), 'utf8').replace('  US -> 500\n', '  US | 500\n  CA | 1500\n  ZZ | 1500\n').replace('  OTHER -> 1500\n', '  OTHER | 1500\n'));
  const rows = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']); assert.equal(rows.code, 0, rows.all); assert.match(rows.out, /TABLE RATE: 2 of its 4 row\(s\) appear in no recorded answer \(ZZ, OTHER\)/);
});

test('a build from a contract that still has debt needs --loose, and the receipt says it was', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'loose.txt': RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'loose.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(rdv(dir, ['build', 'shippingCost', '--n', '2', '--loose']).code, 0);
  for (const i of [1, 2]) writeFileSync(join(dir, `.rederive/units/shipping_cost/build/room-${i}/emit.mjs`), i === 1 ? GOOD_A : GOOD_B);
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all); assert.match(g.out, /The contract still had 2 item\(s\) of debt when it was built \(--loose\)/);
});


test('the dictionary gives each word real types read off its answers, what it is for, and example calls', () => {
  const src = `export function tier(points, name) {\n  if (typeof points !== 'number') return { tier: 'none', next: null };\n  if (points >= 100) return { tier: 'gold', next: null };\n  return { tier: points >= 50 ? 'silver' : 'bronze', next: points >= 50 ? 100 - points : 50 - points };\n}\n`;
  const rows = [[0, 'a'], [10, 'b'], [49, 'c'], [50, 'd'], [75, 'e'], [99, 'f'], [100, 'g'], [250, 'h'], [12, 'i'], [60, 'j'], [null, 'k'], [5, 'l']];
  const dir = project({ 'src/tier.mjs': src, 'rules.txt': 'tier takes a points total and a player name and answers the loyalty tier with the points still needed for the next one.\n\n100 points or more is gold.\n' });
  assert.equal(rdv(dir, ['lock', 'src/tier.mjs', 'tier', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', rows)]).code, 0);
  const d = rdv(dir, ['show']).out;
  assert.match(d, /tier\(points: i64( \| …)?, name: text\) -> record\[next: (i64 \| none|none \| i64), tier: "\w+"( \| "\w+")+\] {3}\[DRAFT, types seen, 2 rule\(s\), 12 recorded answers/);
  assert.match(d, /for: tier takes a points total and a player name and answers the loyalty tier/); assert.match(d, /e\.g\. tier\(\d+, "\w"\) -> \{"next": /);
  const typed = project({ 'ship.mjs': SHIP }); assert.equal(lockShipping(typed).code, 0);
  assert.match(rdv(typed, ['show']).out, /shipping\(cents: i64, country: text\) -> i64 {3}\[LOCKED, 8 recorded answers/, 'a declared signature is shown as declared');
});

test('the spec moves with the behaviour: a changed answer on a word with rules is recorded only with rules that changed; a rules file that drifts is a STOP', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A.replace('return 1500', 'return 2000'));
  const stop = rdv(dir, ['status']); assert.equal(stop.code, 1); assert.match(stop.out, /update its rules to say the new behaviour, then rdv relock shippingCost --accept --reason "<their words>" --rules rules\.txt/);
  const bareAccept = rdv(dir, ['relock', 'shippingCost', '--accept', '--reason', 'other countries now cost 20 dollars']); assert.equal(bareAccept.code, 1);
  assert.match(bareAccept.all, /shippingCost has written rules, and \d+ of its recorded answers changed\. A changed answer means a rule changed, or a rule was missing/);
  const same = rdv(dir, ['relock', 'shippingCost', '--accept', '--reason', 'other countries now cost 20 dollars', '--rules', 'rules.txt']); assert.equal(same.code, 1);
  assert.match(same.all, /holds the rules shippingCost already has, word for word/); assert.equal(rdv(dir, ['status']).code, 1, 'nothing was recorded');
  writeFileSync(join(dir, 'rules.txt'), RULES.replace('1500', '2000'));
  const ok = rdv(dir, ['relock', 'shippingCost', '--accept', '--reason', 'other countries now cost 20 dollars', '--rules', 'rules.txt']); assert.equal(ok.code, 0, ok.all);
  assert.match(ok.out, /and 2000 for every other country/); assert.match(ok.out, /a person's decision: other countries now cost 20 dollars/); assert.equal(rdv(dir, ['status']).code, 0);
  writeFileSync(join(dir, 'rules.txt'), RULES.replace('1500', '2000').replace('ships free', 'ships\n   free'));
  assert.equal(rdv(dir, ['status']).code, 0, 'rewrapping a rule is not a change');
  writeFileSync(join(dir, 'rules.txt'), RULES.replace('1500', '2000') + '3. A negative amount costs nothing.\n');
  const drift = rdv(dir, ['status']); assert.equal(drift.code, 1); assert.match(drift.out, /STOP {2}shippingCost in src\/shippingCost\.mjs\n {2}its rules file rules\.txt no longer says what was recorded\. Its answers have not changed\./);
  const again = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.txt']); assert.equal(again.code, 0, again.all); assert.match(again.out, /3 rule\(s\) written for shippingCost/); assert.equal(rdv(dir, ['status']).code, 0);
});

test('replay: a differential audit against an earlier commit on hidden cases; the coarse form shows no case; the seed decides the cases', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  const same = rdv(dir, ['replay', 'HEAD', '--seed', 'k1']); assert.equal(same.code, 0, same.all); assert.match(same.out, /same {5}shippingCost\s+\d+ hidden cases/); assert.match(same.out, /No word behaves differently on any hidden case/);
  // an edit the recorded answers cannot see: 5000 exactly is recorded, 5000.5 is not
  writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A.replace('cents >= 5000', 'Math.floor(cents) >= 5001 || cents === 5000'));
  assert.equal(rdv(dir, ['status']).code, 0, 'the recorded answers do not notice');
  const full = rdv(dir, ['replay', 'HEAD', '--seed', 'k1', '--n', '400']); assert.equal(full.code, 1, full.all);
  assert.match(full.out, /CHANGED {2}shippingCost\s+\d+ of \d+ hidden cases\n {6}shippingCost\(5000\.\d+, /); assert.match(full.out, /before {2}0\n {10}now {5}(500|1500)/); assert.match(full.out, /use another round \(--round 2\)/);
  const coarse = rdv(dir, ['replay', 'HEAD', '--seed', 'k1', '--n', '400', '--coarse']); assert.equal(coarse.code, 1);
  assert.match(coarse.out, /CHANGED {2}shippingCost\s+\d+ of \d+ hidden cases {3}\[[0-9a-f]{8}/); assert.doesNotMatch(coarse.out, /shippingCost\(|before|5000\./, 'no case, call or answer is shown');
  assert.equal(rdv(dir, ['replay', 'HEAD', '--seed', 'k1', '--n', '400', '--coarse']).out, coarse.out, 'the same seed gives the same audit');
  assert.notEqual(rdv(dir, ['replay', 'HEAD', '--seed', 'k2', '--n', '400', '--coarse']).out, coarse.out, 'another seed gives other cases');
  assert.notEqual(rdv(dir, ['replay', 'HEAD', '--seed', 'k1', '--n', '400', '--coarse', '--round', '2']).out, coarse.out, 'another round gives other cases');
  assert.equal(rdv(dir, ['replay', 'nope']).code, 2);
});

test('replay: a word whose recorded inputs have a key every object carries (constructor, toString) is still given hidden cases', () => {
  // the hidden cases are made by recombining recorded inputs; looking such a key up on the other inputs once found a function there, and the word was reported BROKE
  const dir = project({ 'src/keyCount.mjs': 'export function keyCount(o) { return o !== null && typeof o === "object" ? Object.keys(o).length : -1; }\n' });
  const rows = [[{ constructor: 1 }], [{ toString: 'x', a: 1 }], [{ a: 1, b: 2 }], [{ hasOwnProperty: true, constructor: 2 }], [{}], [null], [{ a: 3 }], [{ b: 4, toString: 'y' }], [{ constructor: 3, c: 5 }], [{ valueOf: 0 }]];
  assert.equal(rdv(dir, ['lock', 'src/keyCount.mjs', 'keyCount', '--inputs', inputs(dir, 'in.json', rows)]).code, 0);
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  for (const seed of ['k1', 'k2', 'k3']) { const r = rdv(dir, ['replay', 'HEAD', '--seed', seed]); assert.equal(r.code, 0, r.all); assert.match(r.out, /same {5}keyCount\s+\d+ hidden cases/); assert.doesNotMatch(r.all, /BROKE|not valid JSON/); }
});

test('replay --remote: more words than the verifier takes in one request are sent in groups and reported together', async () => {
  const N = 61; const files: Record<string, string> = {}; for (let i = 1; i <= N; i++) files[`src/w${i}.mjs`] = `export function w${i}(n) { return n + ${i}; }\n`;
  const dir = project(files); inputs(dir, 'in.json', [[1], [2], [3], [4], [5], [6], [7], [8]]);
  for (let i = 1; i <= N; i++) assert.equal(rdv(dir, ['lock', `src/w${i}.mjs`, `w${i}`, '--inputs', 'in.json', '--no-strength']).code, 0);
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  // the verifier of this repository, on this machine: it refuses a request of more than 60 words
  const server = spawn(process.execPath, [join(dirname(RDV), '..', 'infra', 'verifier', 'local.mjs')], { env: { ...process.env, RDV_REPLAY_SEED: 'held', RDV_VERIFIER_TOKEN: 'tok', RDV_CASES: '20' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const url: string = await new Promise((resolve, reject) => { server.stdout.on('data', (d) => { const m = String(d).match(/listening (\S+)/); if (m) resolve(m[1]); }); server.on('exit', () => reject(new Error('the local verifier did not start'))); });
    const r = spawnSync(process.execPath, [...process.execArgv, RDV, 'replay', 'HEAD', '--remote', url, '--token', 'tok', '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 240_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } });
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.doesNotMatch(r.stdout + r.stderr, /send between 1 and/);
    assert.equal((r.stdout.match(/^ {2}yes {9}w\d+ /gm) ?? []).length, N, 'every word is answered for, in one report'); assert.equal((r.stdout.match(/Held-out audit by/g) ?? []).length, 1);
    assert.match(r.stdout, /Nothing sent behaves differently on the held-out cases/);
  } finally { server.kill(); }
});
