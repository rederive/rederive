// Tests for `rdv move` (cli/locks/move.mjs): a path is an address. A word's files can be moved, and the imports that lead to them
// readdressed, without its rules, its recorded answers, its build, its standing or the record of a person's declaration changing; a
// move that would change any of those is refused with every file put back.
// Each test drives the real CLI in a throwaway project (see locks.test.helpers.mts). No test declares a word working through rdv:
// the highest standing reached here is CANDIDATE, and what a move leaves of a declaration is tested on the lock's own data.
// Run: npx tsx --test cli/locks-move.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { project, rdv, inputs, GOOD_A, GOOD_B, MANY, RULES, auditClean } from './locks.test.helpers.mts';

const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const lockOf = (dir: string, unit: string) => JSON.parse(readFileSync(join(dir, `.rederive/units/${unit}/lock.json`), 'utf8'));
const sirOf = (dir: string, unit: string) => readFileSync(join(dir, `.rederive/units/${unit}/sir/${unit}.sir`), 'utf8');
/** Every file of a project with the fingerprint of its bytes: what "nothing on disk changed" is compared by. The cache rdv keeps between runs is not part of the project. */
const snapshot = (dir: string) => { const out: Record<string, string> = {}; const walk = (d: string) => { for (const n of readdirSync(join(dir, d)).sort()) { const rel = d ? `${d}/${n}` : n; if (rel === '.rederive/cache') continue;
  if (statSync(join(dir, rel)).isDirectory()) walk(rel); else out[rel] = sha(readFileSync(join(dir, rel))); } }; walk(''); return out; };
/** A word held where it stands and taken as far as a test can take one: built twice from its rules, attacked without a split, read without a difference. */
const candidate = () => { const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES }); const unit = join(dir, '.rederive/units/shipping_cost');
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const b = rdv(dir, ['build', 'shippingCost', '--n', '2', '--loose']); assert.equal(b.code, 0, b.all); writeFileSync(join(unit, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(unit, 'build/room-2/emit.mjs'), GOOD_B);
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all);
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0); writeFileSync(join(unit, 'challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 30 }, (_, i) => [4990 + i, i % 2 ? 'US' : 'CA']))); writeFileSync(join(unit, 'challenge/room-1/questions.txt'), '');
  const c = rdv(dir, ['challenge', 'shippingCost', '--grade']); assert.equal(c.code, 0, c.all); auditClean(dir);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^CANDIDATE {2}shippingCost/m); return dir; };

test('a leaf word moves with its rules file and its inputs file: it keeps its standing, its answers and its record, and only addresses differ', () => {
  const dir = candidate(); const before = lockOf(dir, 'shipping_cost'); const code = readFileSync(join(dir, before.source), 'utf8'); const sirBefore = sirOf(dir, 'shipping_cost');
  assert.equal(before.source, 'src/shippingCost.mjs'); assert.equal(before.rulesFile.path, 'rules.txt'); mkdirSync(join(dir, 'inputs')); inputs(dir, 'inputs/shippingCost.json', MANY);
  const oracle = readFileSync(join(dir, '.rederive/units/shipping_cost/oracles/shipping_cost.json'), 'utf8');
  const m = rdv(dir, ['move', 'shippingCost', 'lib/pricing/shippingCost.mjs', '--rules', 'lib/pricing/shippingCost.sir', '--inputs', 'lib/pricing/shippingCost.inputs.json']); assert.equal(m.code, 0, m.all);
  assert.match(m.out, /shippingCost {3}src\/shippingCost\.mjs -> lib\/pricing\/shippingCost\.mjs/); assert.match(m.out, /Moved: 1 word\(s\)/); assert.match(m.out, /only addresses differ/);
  // the files are where they were sent, byte for byte, and nothing is left where they were
  assert.equal(readFileSync(join(dir, 'lib/pricing/shippingCost.mjs'), 'utf8'), code); assert.ok(!existsSync(join(dir, 'src/shippingCost.mjs'))); assert.ok(!existsSync(join(dir, 'rules.txt'))); assert.ok(!existsSync(join(dir, 'inputs/shippingCost.json')));
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'lib/pricing/shippingCost.inputs.json'), 'utf8')), MANY);
  // it stands where it stood and gives its recorded answers
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^CANDIDATE {2}shippingCost {3}lib\/pricing\/shippingCost\.mjs/m); const all = rdv(dir, ['locks']); assert.equal(all.code, 0, all.all);
  assert.equal(readFileSync(join(dir, '.rederive/units/shipping_cost/oracles/shipping_cost.json'), 'utf8'), oracle, 'the recorded answers are the same bytes');
  // the record: the two paths, the cites that named the code as it stood, and a line of history; everything else as it was
  const after = lockOf(dir, 'shipping_cost'); assert.equal(after.source, 'lib/pricing/shippingCost.mjs'); assert.deepEqual(after.rulesFile, { path: 'lib/pricing/shippingCost.sir', digest: before.rulesFile.digest });
  assert.equal(after.history.length, before.history.length + 1); const h = after.history.at(-1); assert.equal(h.from, 'src/shippingCost.mjs'); assert.equal(h.to, 'lib/pricing/shippingCost.mjs'); assert.match(h.moved, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(h.rules, { from: 'rules.txt', to: 'lib/pricing/shippingCost.sir' });
  for (const s of after.sources) assert.doesNotMatch(String(s.cite), /src\/shippingCost\.mjs/);
  const rest = ({ source, rulesFile, sources, history, ...r }: any) => r; assert.deepEqual(rest(after), rest(before), 'rules, signature, types, build, passes, audits and points are untouched');
  assert.deepEqual(after.sources.map(({ cite, ...s }: any) => s), before.sources.map(({ cite, ...s }: any) => s));
  // the contract: its address lines and no other, in the unit and in the author's copy
  const sirAfter = sirOf(dir, 'shipping_cost'); const a = sirBefore.split('\n'), b = sirAfter.split('\n'); assert.equal(a.length, b.length);
  const differ = a.map((l, i) => [l, b[i]]).filter(([x, y]) => x !== y); assert.ok(differ.length >= 1); for (const [x, y] of differ) { assert.match(x, /^(ANCHOR|PROVENANCE) /); assert.equal(y, x.replace('src/shippingCost.mjs', 'lib/pricing/shippingCost.mjs')); }
  assert.equal(readFileSync(join(dir, 'lib/pricing/shippingCost.sir'), 'utf8'), sirAfter);
  assert.match(readFileSync(join(dir, '.rederive/DICTIONARY.md'), 'utf8'), /lib\/pricing\/shippingCost\.mjs/);
});

test('a declaration is not touched by a move: who declared the word, when, and at which stamp stay exactly as recorded', () => {
  // the record of a declaration is put into the lock's own data here, as rdv keeps one; no word is declared through rdv by a test
  const dir = candidate(); const path = join(dir, '.rederive/units/shipping_cost/lock.json'); const declared = { by: 'A Person', at: '2026-11-01', was: 'CANDIDATE', note: 'ACCEPTED shippingCost @0123456789', points: 1, undecided: 0, openQuestions: 0 };
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), accepted: declared }, null, 1) + '\n');
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^ACCEPTED {2}shippingCost/m);
  const m = rdv(dir, ['move', 'shippingCost', 'lib/shippingCost.mjs']); assert.equal(m.code, 0, m.all);
  assert.deepEqual(lockOf(dir, 'shipping_cost').accepted, declared); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^ACCEPTED {2}shippingCost {3}lib\/shippingCost\.mjs/m);
  assert.equal(lockOf(dir, 'shipping_cost').rulesFile.path, 'rules.txt', 'a rules file that was not asked to move stays where it is'); assert.match(readFileSync(join(dir, 'rules.txt'), 'utf8'), /^ANCHOR lib\/shippingCost\.mjs export shippingCost/m);
});

const BAND = 'export function band(n) { return n > 100 ? 3 : n > 10 ? 2 : n > 0 ? 1 : 0; }\n';
const LABEL = 'export function label(b) { return b === 3 ? "gold" : b === 2 ? "silver" : b === 1 ? "bronze" : "none"; }\n';
const MEDAL = "import { band } from './band.mjs';\nimport { label } from './label.mjs';\n// the medal for a score\nexport function medal(n) { return label(band(n)); }\n";
/** A composition, built: medal calls band and label, each in its own file, and two composers' builds matched its held-back answers. */
const composed = () => {
  const dir = project({ 'src/band.mjs': BAND, 'src/label.mjs': LABEL, 'src/medal.mjs': MEDAL, 'src/use.mjs': "import { medal } from './medal.mjs';\nexport const best = () => medal(101);\n",
    'medal.sir': 'SIG medal(n: i64) -> text\nENVELOPE n is any whole number.\nDEPENDS-ON band, label\nDESCRIPTION The medal for a score.\nBEHAVIOR\nR1 The answer is label of the band of n.\n' });
  const many = Array.from({ length: 60 }, (_, i) => [i * 5 - 20]); const bands = Array.from({ length: 20 }, (_, i) => [i - 1]);
  assert.equal(rdv(dir, ['lock', 'src/band.mjs', 'band', '--inputs', inputs(dir, 'b.json', many)]).code, 0); assert.equal(rdv(dir, ['lock', 'src/label.mjs', 'label', '--inputs', inputs(dir, 'l.json', bands)]).code, 0);
  const l = rdv(dir, ['lock', 'src/medal.mjs', 'medal', '--rules', 'medal.sir', '--inputs', inputs(dir, 'm.json', many)]); assert.equal(l.code, 0, l.all);
  const st = rdv(dir, ['build', 'medal', '--loose']); assert.equal(st.code, 0, st.all);
  for (const i of [1, 2, 3]) writeFileSync(join(dir, `.rederive/units/medal/build/room-${i}/emit.mjs`), "import { band, label } from './words.mjs';\nexport function medal(n) { return label(band(n)); }\n");
  const g = rdv(dir, ['build', 'medal', '--grade']); assert.equal(g.code, 0, g.all); assert.match(g.out, /3 of 3 matched all/);
  return dir;
};
const standing = (dir: string, name: string) => rdv(dir, ['show', name]).out.split('\n')[0].split(/ {2,}/)[0];

test('a composing word and a word it imports move to different folders: both keep their standing, and the imports lead where they led', () => {
  const dir = composed(); const was = { medal: standing(dir, 'medal'), band: standing(dir, 'band'), label: standing(dir, 'label') }; const before = lockOf(dir, 'medal');
  assert.equal(before.source, 'src/medal.mjs'); assert.ok(before.verified, 'medal is built'); assert.equal(before.verified.sourceSha, sha(readFileSync(join(dir, 'src/medal.mjs'))));
  writeFileSync(join(dir, 'moves.json'), JSON.stringify([{ name: 'band', to: 'lib/scores/band.mjs' }, { name: 'medal', to: 'lib/awards/medal.mjs' }]));
  const m = rdv(dir, ['move', '--moves', 'moves.json']); assert.equal(m.code, 0, m.all); assert.match(m.out, /Moved: 2 word\(s\), and an import readdressed in 1 other file\(s\)/);
  // the composition's own imports, and the import of it in a file that is no word
  assert.equal(readFileSync(join(dir, 'lib/awards/medal.mjs'), 'utf8'), MEDAL.replace("'./band.mjs'", "'../scores/band.mjs'").replace("'./label.mjs'", "'../../src/label.mjs'"));
  assert.equal(readFileSync(join(dir, 'src/use.mjs'), 'utf8'), "import { medal } from '../lib/awards/medal.mjs';\nexport const best = () => medal(101);\n"); assert.equal(readFileSync(join(dir, 'lib/scores/band.mjs'), 'utf8'), BAND);
  // both stand where they stood: the build of medal was of this code, whose only change is where two imports lead
  assert.deepEqual({ medal: standing(dir, 'medal'), band: standing(dir, 'band'), label: standing(dir, 'label') }, was); assert.doesNotMatch(rdv(dir, ['show', 'medal']).out, /the file has been edited since/);
  const all = rdv(dir, ['locks']); assert.equal(all.code, 0, all.all);
  const after = lockOf(dir, 'medal'); assert.equal(after.verified.sourceSha, sha(readFileSync(join(dir, 'lib/awards/medal.mjs'))), 'the fingerprint of the built code follows the file');
  assert.deepEqual(after.history.at(-1).code, { from: before.verified.sourceSha, to: after.verified.sourceSha }); assert.deepEqual({ ...after.verified, sourceSha: '' }, { ...before.verified, sourceSha: '' });
  assert.deepEqual(after.extra, before.extra, 'what it was composed from is as it was'); assert.equal(lockOf(dir, 'label').source, 'src/label.mjs'); assert.equal(lockOf(dir, 'label').history.length, 0);
  // an edit is still an edit: the same file with one more character of code is no longer the built code
  writeFileSync(join(dir, 'lib/awards/medal.mjs'), readFileSync(join(dir, 'lib/awards/medal.mjs'), 'utf8').replace('return label(band(n));', 'return label(band(n)) ;'));
  assert.match(rdv(dir, ['show', 'medal']).out, /the file has been edited since/);
});

test('the history shows each move, and a move back restores the code files byte for byte', () => {
  const dir = composed(); const first = { band: readFileSync(join(dir, 'src/band.mjs')), medal: readFileSync(join(dir, 'src/medal.mjs')), use: readFileSync(join(dir, 'src/use.mjs')) }; const built = lockOf(dir, 'medal').verified.sourceSha;
  writeFileSync(join(dir, 'there.json'), JSON.stringify([{ name: 'band', to: 'lib/scores/band.mjs' }, { name: 'medal', to: 'lib/awards/medal.mjs' }]));
  writeFileSync(join(dir, 'back.json'), JSON.stringify([{ name: 'band', to: 'src/band.mjs' }, { name: 'medal', to: 'src/medal.mjs' }]));
  assert.equal(rdv(dir, ['move', '--moves', 'there.json']).code, 0); assert.notDeepEqual(readFileSync(join(dir, 'lib/awards/medal.mjs')), first.medal);
  const back = rdv(dir, ['move', '--moves', 'back.json']); assert.equal(back.code, 0, back.all);
  assert.deepEqual(readFileSync(join(dir, 'src/band.mjs')), first.band); assert.deepEqual(readFileSync(join(dir, 'src/medal.mjs')), first.medal); assert.deepEqual(readFileSync(join(dir, 'src/use.mjs')), first.use);
  assert.ok(!existsSync(join(dir, 'lib/awards/medal.mjs'))); assert.ok(!existsSync(join(dir, 'lib/scores/band.mjs')));
  const h = lockOf(dir, 'medal').history; assert.equal(h.length, 2); assert.deepEqual(h.map((x: any) => [x.from, x.to]), [['src/medal.mjs', 'lib/awards/medal.mjs'], ['lib/awards/medal.mjs', 'src/medal.mjs']]);
  assert.equal(lockOf(dir, 'medal').verified.sourceSha, built, 'and the fingerprint of its build is the one it had'); assert.match(sirOf(dir, 'medal'), /^ANCHOR src\/medal\.mjs export medal/m);
  assert.deepEqual(lockOf(dir, 'band').history.map((x: any) => x.to), ['lib/scores/band.mjs', 'src/band.mjs']); assert.equal(rdv(dir, ['locks']).code, 0);
});

test('a move that would change an answer is refused, and nothing on disk changes', () => {
  // a word that reads a file beside its own code answers differently from another folder: its address is part of what it does
  const dir = project({ 'src/rate.mjs': "import { readFileSync } from 'node:fs';\nexport function rate(country) { const t = JSON.parse(readFileSync(new URL('./rates.json', import.meta.url), 'utf8')); return t[country] ?? t.OTHER; }\n", 'src/rates.json': '{"US":500,"OTHER":1500}', 'src/ship.mjs': GOOD_A });
  assert.equal(rdv(dir, ['lock', 'src/rate.mjs', 'rate', '--inputs', inputs(dir, 'r.json', ['US', 'CA', '', 'us', 'DE', 'FR', 'OTHER', 'MX', 'JP', 'BR', 'IN', 'ZA'].map((c) => [c]))]).code, 0); assert.equal(rdv(dir, ['lock', 'src/ship.mjs', 'shippingCost', '--inputs', inputs(dir, 's.json', MANY)]).code, 0);
  const was = snapshot(dir);
  writeFileSync(join(dir, 'moves.json'), JSON.stringify([{ name: 'shippingCost', to: 'lib/ship.mjs' }, { name: 'rate', to: 'lib/rate.mjs' }])); const withList = snapshot(dir);
  const m = rdv(dir, ['move', '--moves', 'moves.json']); assert.equal(m.code, 1, m.all); assert.match(m.err, /Nothing was moved: every file is as it was\./); assert.match(m.err, /rate: it would no longer give its recorded answers\./);
  assert.deepEqual(snapshot(dir), withList, 'the word that could have moved was put back with the one that could not'); assert.ok(!existsSync(join(dir, 'lib'))); assert.equal(Object.keys(was).length + 1, Object.keys(withList).length);
  assert.equal(rdv(dir, ['locks']).code, 0);
  // and the one that can move, moves when asked for alone
  assert.equal(rdv(dir, ['move', 'shippingCost', 'lib/ship.mjs']).code, 0); assert.ok(existsSync(join(dir, 'lib/ship.mjs')));
});

test('a move that would change what a contract states is refused, and nothing on disk changes', () => {
  // an author who anchors a contract to the code by its path has made the path part of what the contract states: readdressing that line would change the contract
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': `FIDELITY spec\nANCHOR src/shippingCost.mjs export shippingCost is the rate card, as Ann wrote it in 2025\nSIG shipping_cost(cents: f64, country: text) -> i64\nENVELOPE cents is any number and country any text.\nDESCRIPTION What an order pays for shipping, in cents.\nBEHAVIOR\nR1 An order of 5000 cents or more ships free: the answer is 0.\nR2 Otherwise the answer is 500 when the country is exactly "US", and 1500 for every other country.\n` });
  const l = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(l.code, 0, l.all);
  assert.match(lockOf(dir, 'shipping_cost').contract.anchor, /as Ann wrote it in 2025/); const was = snapshot(dir);
  const m = rdv(dir, ['move', 'shippingCost', 'lib/shippingCost.mjs']); assert.equal(m.code, 1, m.all); assert.match(m.err, /shippingCost: its contract would change in more than its address\./);
  assert.deepEqual(snapshot(dir), was); assert.equal(rdv(dir, ['locks']).code, 0);
});

test('what cannot be moved is said before anything is touched: an unknown word, a place that is taken, a file that holds other held functions, a request that is not a list of moves', () => {
  const dir = project({ 'src/a.mjs': GOOD_A, 'src/two.mjs': 'export function one(n) { return n + 1; }\nexport function two(n) { return n + 2; }\n', 'lib/taken.mjs': '// here already\n', 'rules.txt': RULES });
  assert.equal(rdv(dir, ['lock', 'src/a.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  for (const f of ['one', 'two']) assert.equal(rdv(dir, ['lock', 'src/two.mjs', f, '--inputs', inputs(dir, `${f}.json`, Array.from({ length: 16 }, (_, i) => [i * 3 - 5]))]).code, 0);
  const was = snapshot(dir); const refused = (args: string[], why: RegExp) => { const r = rdv(dir, ['move', ...args]); assert.equal(r.code, 1, r.all); assert.match(r.err, /Nothing was moved/); assert.match(r.err, why); assert.deepEqual(snapshot(dir), was); };
  refused(['nobody', 'lib/x.mjs'], /nothing called nobody is held here\./);
  refused(['shippingCost', 'lib/taken.mjs'], /lib\/taken\.mjs is already there\. Nothing is written over\./);
  refused(['shippingCost', '../out/a.mjs'], /\.\.\/out\/a\.mjs is not a path inside this project\./);
  refused(['shippingCost', 'lib/a.ts'], /shippingCost is src\/a\.mjs, and lib\/a\.ts is another kind of file\./);
  refused(['one', 'lib/one.mjs'], /one is held in src\/two\.mjs, which holds 1 other held function\(s\)\. rdv move moves a word that has its file to itself/);
  refused(['shippingCost', 'lib/a.mjs', '--rules', 'lib/taken.mjs'], /lib\/taken\.mjs is already there/);
  refused(['shippingCost', 'lib/a.mjs', '--inputs', 'lib/a.inputs.json'], /shippingCost has no inputs file that rdv can find, so there is none to move\./);
  writeFileSync(join(dir, 'm.json'), JSON.stringify([{ name: 'shippingCost', to: 'lib/a.mjs' }, { name: 'shippingCost', to: 'lib/b.mjs' }, { name: 'one', from: 'x' }, 7])); { const r = rdv(dir, ['move', '--moves', 'm.json']); assert.equal(r.code, 1);
    assert.match(r.err, /move 3: "from" is not something a move has\./); assert.match(r.err, /move 4: it is not a record\./); assert.ok(!existsSync(join(dir, 'lib/a.mjs'))); }
  writeFileSync(join(dir, 'm.json'), JSON.stringify([{ name: 'shippingCost', to: 'lib/a.mjs' }, { name: 'shippingCost', to: 'lib/b.mjs' }])); { const r = rdv(dir, ['move', '--moves', 'm.json']); assert.equal(r.code, 1); assert.match(r.err, /shippingCost, or lib\/a\.mjs, is named more than once in this request\./); assert.ok(!existsSync(join(dir, 'lib/a.mjs'))); }
  // --check does the whole move, says what it would say, and puts every file back
  const c = rdv(dir, ['move', 'shippingCost', 'lib/a.mjs', '--check']); assert.equal(c.code, 0, c.all); assert.match(c.out, /Checked, and every file put back: 1 word\(s\)/); assert.ok(!existsSync(join(dir, 'lib/a.mjs'))); assert.ok(existsSync(join(dir, 'src/a.mjs')));
});

test('a moved word is the same word to rdv replay: its earlier version is read from the address it had at the earlier commit', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  const m = rdv(dir, ['move', 'shippingCost', 'lib/shippingCost.mjs']); assert.equal(m.code, 0, m.all);
  // told to git as git mv would tell it: the old path is staged as gone and the new one as added
  assert.match(git('status', '--short').stdout, /^R {2}src\/shippingCost\.mjs -> lib\/shippingCost\.mjs$/m);
  const same = rdv(dir, ['replay', 'HEAD', '--seed', 'k1']); assert.equal(same.code, 0, same.all); assert.match(same.out, /same {5}shippingCost\s+\d+ hidden cases/, 'compared with the earlier code, not passed over as a new word');
  // and a change of behaviour made after the move is still caught against the code at its earlier address
  writeFileSync(join(dir, 'lib/shippingCost.mjs'), GOOD_A.replace('cents >= 5000', 'cents >= 5001'));
  const changed = rdv(dir, ['replay', 'HEAD', '--seed', 'k1', '--n', '400', '--coarse']); assert.equal(changed.code, 1, changed.all);
});
