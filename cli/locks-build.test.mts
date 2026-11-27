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
import { project, rdv, inputs, SHIP, SHIP_ROWS, lockShipping, bare, REF, GOOD_A, GOOD_B, WRONG, staged, pendingWord, splitPass, auditClean } from './locks.test.helpers.mts';

test('a lock measures its own strength and the receipt names what would slip past; locking again with inputs adds to it', () => {
  const dir = project({ 'ship.mjs': SHIP });
  const weak = rdv(dir, ['lock', 'ship.mjs', 'shipping', '--inputs', inputs(dir, 'weak.json', [[0, 'US'], [1, 'US'], [2, 'CA'], [3, 'CA'], [4, 'US']])]);
  assert.match(weak.out, /Strength: catches \d+ of \d+ deliberate breaks/); assert.match(weak.out, /slips past, line 2: ">=" became ">"/); assert.match(weak.out, /rdv lock shipping --inputs <file>/);
  const more = inputs(dir, 'more.json', SHIP_ROWS);
  const again = rdv(dir, ['lock', 'ship.mjs', 'shipping', '--inputs', more]);   // the same command a second time: more answers, not an error
  assert.equal(again.code, 0, again.all); assert.match(again.out, /shipping: 5 -> \d+ recorded answers/); assert.doesNotMatch(again.out, /slips past/);
  const byName = rdv(dir, ['lock', 'Shipping', '--inputs', inputs(dir, 'one.json', [[123456, 'MX']])]);   // or just its name, however it is cased
  assert.equal(byName.code, 0, byName.all); assert.match(byName.out, /recorded answers\.\n/);
  const nothing = rdv(dir, ['lock', 'ship.mjs', 'shipping']); assert.equal(nothing.code, 2); assert.match(nothing.all, /usage: rdv lock/);
  assert.match(rdv(dir, ['lock', 'ship.mjs', 'somethingElse', '--from', 'nope']).all, /nothing by that name is locked/);
});

test('bare rdv says where the project stands and exits 1 on a STOP; rdv show is the dictionary or one receipt', () => {
  const dir = project({ 'ship.mjs': SHIP });
  const empty = bare(dir); assert.equal(empty.code, 0); assert.match(empty.out, /not set up on this machine yet/); assert.match(empty.out, /Nothing is locked here yet/);
  lockShipping(dir);
  const ok = bare(dir); assert.equal(ok.code, 0, ok.out + ok.err); assert.match(ok.out, /1 held function\(s\): all still do what they did/); assert.match(ok.out, /ok {4}shipping\s+locked\s+8 answers {2}catches \d+\/\d+/); assert.match(ok.out, /pending or candidate: built to written rules, with no outside evidence yet \(not verified\)/);
  assert.match(bare(dir, ['show']).out, /Project dictionary: 1 word\(s\)/);
  assert.match(bare(dir, ['show', 'shipping']).out, /LOCKED {2}shipping/);
  assert.equal(bare(dir, ['show', 'nope']).code, 2);
  writeFileSync(join(dir, 'ship.mjs'), SHIP.replace('1500', '1600'));
  const stop = bare(dir); assert.equal(stop.code, 1); assert.match(stop.out, /1 changed/); assert.match(stop.out, /STOP {2}shipping in ship\.mjs/);
  const stale = bare(dir, ['relock', 'Shipping', '--accept', '--reason', 'new rate']); assert.equal(stale.code, 0, stale.out + stale.err); assert.match(stale.out, /Strength: catches/);   // measured again after the change
});

test('relock lists EVERY changed answer, not only the first few, so the whole change can be judged before it is recorded', () => {
  const dir = project({ 'm.mjs': `export function fee(n) { return n * 2; }\n` });
  const rows = Array.from({ length: 30 }, (_, i) => [i + 1]);
  assert.equal(rdv(dir, ['lock', 'm.mjs', 'fee', '--inputs', inputs(dir, 'in.json', rows), '--no-strength']).code, 0);
  writeFileSync(join(dir, 'm.mjs'), `export function fee(n) { return n * 3; }\n`);
  const look = rdv(dir, ['relock', 'fee']); assert.equal(look.code, 1);
  assert.match(look.out, /30 of 30 recorded answers would change/);
  for (const n of [1, 9, 17, 30]) assert.match(look.out, new RegExp(`fee\\(${n}\\)\\n\\s+was  ${n * 2}\\b`), `input ${n} is listed`);
});

test('answers recorded from a reference are RECORDED, not locked; build stages a clean room per builder with the rules and only the visible answers', () => {
  const { dir, s } = staged();
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /RECORDED {2}shippingCost {3}answers from the old checkout/);
  assert.match(s.out, /2 rule\(s\) written into the contract; \d+ answers are visible to builders and the rest are held back/); assert.match(s.out, /Start 3 independent builders/);
  const room = join(dir, '.rederive/units/shipping_cost/build/room-2'); const contract = readFileSync(join(room, 'contract.sir'), 'utf8');
  assert.match(contract, /^R1 An order of 5000 cents or more ships free: the answer is 0\.$/m); assert.match(contract, /^R2 Otherwise [^\n]*\n\s+and 1500 for every other country\.$/m);
  assert.doesNotMatch(contract, /ref\.mjs|old checkout|^ORACLE value|^ANCHOR /m, 'a builder is not told where the answers came from');
  const oracle = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/oracles/shipping_cost.json'), 'utf8'));
  assert.equal(readFileSync(join(room, 'examples.txt'), 'utf8').trim().split('\n').length, oracle.frozen.length, 'only the visible answers are in the room');
  assert.match(readFileSync(join(room, 'BRIEF.md'), 'utf8'), /export function shippingCost\(cents, country\)/);
});

test('two builds that match every held-back answer make it VERIFIED; the winner is installed byte for byte; an edit takes the word back to locked', () => {
  const { dir, emit } = staged(); emit(1, GOOD_A); emit(2, GOOD_B); emit(3, WRONG);
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /builder 3: visible \d+\/\d+, held back \d+\/\d+ {3}MISSES/); assert.match(g.out, /VERIFIED {2}shippingCost {3}src\/shippingCost\.mjs/); assert.match(g.out, /2 of 3 matched all \d+ held-back answers they never saw/);
  assert.equal(readFileSync(join(dir, 'src/shippingCost.mjs'), 'utf8'), GOOD_A, 'what was graded is what is installed');
  assert.match(readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.sir'), 'utf8'), /^NOTE built: 2 of 3 independent builds/m);
  assert.match(bare(dir).out, /ok {4}shippingCost\s+verified/); assert.match(rdv(dir, ['show']).out, /\[VERIFIED,[^\]]* \d+ recorded answers/);
  const added = rdv(dir, ['lock', 'shippingCost', '--inputs', inputs(dir, 'late.json', [[123, 'JP'], [4, 'US']])]); assert.equal(added.code, 0, added.all);
  assert.match(added.out, /\[2\]\s+2 {2}this code's own behavior \(holds it steady; not evidence it is right\).*\(added after it was built\)/);
  // an edit elsewhere in the file is not an edit to this word. With the file as it was built held in git, a function added beside it
  // and a comment after it leave it verified; a statement the file runs when loaded, or a change inside the function, do not
  { const gitB = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); gitB('init', '-q'); gitB('add', '-A'); assert.equal(gitB('commit', '-qm', 'built').status, 0);
    writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A + 'export function other() { return 1; }\n// tidied\n'); assert.match(bare(dir).out, /ok {4}shippingCost\s+verified/, 'a neighbour was added, and this word is what it was');
    writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A + 'globalThis.touched = 1;\n'); assert.match(bare(dir).out, /ok {4}shippingCost\s+locked/, 'what the file runs when it is loaded may touch anything'); }
  writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A.replace('{', '{ /* tidied */'));
  assert.match(bare(dir).out, /ok {4}shippingCost\s+locked/); assert.match(rdv(dir, ['show', 'shippingCost', '--no-strength']).out, /It was built and graded on .* edited since/);
  writeFileSync(join(dir, 'src/shippingCost.mjs'), WRONG); assert.equal(bare(dir).code, 1, 'and it is still held to its recorded answers');
});

test('fewer than two matching builds is NOT VERIFIED and installs nothing; too few held-back answers refuses to stage at all', () => {
  const { dir, emit } = staged(); emit(1, GOOD_A); emit(2, WRONG);
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 1);
  assert.match(g.out, /builder 3: wrote nothing/); assert.match(g.out, /NOT VERIFIED\. 1 of 3 builds matched every answer/); assert.match(g.out, /recorded {2}0\n\s+it gave {3}(500|1500)/); assert.match(g.out, /rules leave room for two readings/);
  assert.equal(existsSync(join(dir, 'src/shippingCost.mjs')), false);
  const few = project({ 'ref.mjs': REF, 'rules.txt': '1. Free at 5000 cents or more.\n' }); rdv(few, ['lock', 'ref.mjs', 'ref', '--name', 'cost', '--inputs', inputs(few, 'in.json', SHIP_ROWS)]);
  const s = rdv(few, ['build', 'cost', '--rules', 'rules.txt', '--into', 'cost.mjs', '--loose']); assert.equal(s.code, 1); assert.match(s.all, /too few to judge a build on/);
  assert.match(rdv(few, ['build', 'nothingYet', '--rules', 'rules.txt', '--into', 'x.mjs', '--loose']).all, /Record them first from something that already behaves the way you want/);
});

// ---- where answers come from, and what a built word may be called
test('every recorded answer has a source on the receipt; a requested change turns its answers into the person\'s decision', () => {
  const dir = project({ 'ship.mjs': SHIP }); const r = lockShipping(dir);
  assert.match(r.out, /Where its answers come from:\n\s+\[1\]\s+8 {2}this code's own behavior \(holds it steady; not evidence it is right\): ship\.mjs as it stood/);
  writeFileSync(join(dir, 'ship.mjs'), SHIP.replace('>= 5000', '> 5000'));
  const acc = rdv(dir, ['relock', 'shipping', '--accept', '--reason', 'free shipping starts above 50 dollars']); assert.equal(acc.code, 0, acc.all);
  assert.match(acc.out, /\[1\]\s+7 {2}this code's own behavior/); assert.match(acc.out, /\[2\]\s+1 {2}a person's decision: free shipping starts above 50 dollars/);
});

test('a strong source must be named; real answers the code does not give are refused, not recorded', () => {
  const dir = project({ 'ship.mjs': SHIP });
  const unnamed = rdv(dir, ['lock', 'ship.mjs', 'shipping', '--inputs', inputs(dir, 'in.json', SHIP_ROWS), '--source', 'reference']); assert.equal(unnamed.code, 2); assert.match(unnamed.all, /a strong source is named, or it is not one/);
  lockShipping(dir);
  writeFileSync(join(dir, 'real.json'), JSON.stringify([{ args: [5000, 'US'], expected: 0 }, { args: [100, 'CA'], expected: 999 }]));
  const noCite = rdv(dir, ['lock', 'shipping', '--anchors', 'real.json']); assert.equal(noCite.code, 2); assert.match(noCite.all, /needs --cite/);
  const clash = rdv(dir, ['lock', 'shipping', '--anchors', 'real.json', '--cite', 'the 2025 rate card']); assert.equal(clash.code, 1);
  assert.match(clash.all, /does not give 1 of the real answers/); assert.match(clash.all, /the real answer is 999 {3}the code gives 1500/); assert.match(clash.all, /Nothing was recorded/);
  assert.equal(JSON.parse(readFileSync(join(dir, '.rederive/units/shipping/oracles/shipping.json'), 'utf8')).frozen.length + JSON.parse(readFileSync(join(dir, '.rederive/units/shipping/oracles/shipping.json'), 'utf8')).heldout.length, 8);
});

test('a build that dissents is a question even when enough others agree: the word is built, and the dissent becomes an open point', () => {
  const { dir, emit } = pendingWord(3); emit(1, GOOD_A); emit(2, GOOD_B);
  emit(3, GOOD_A.replace('return 1500;', 'return 1000;'));   // followed "the same rules" and answers differently for other countries
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all); assert.match(g.out, /builder 3: .*MISSES/); assert.match(g.out, /^PENDING {2}shippingCost/m);
  assert.match(g.out, /The builders were unsure about 2 point\(s\)/); assert.match(g.out, /builder 3: A build that followed the same rules gives a different answer for shippingCost\(/);
  const q = rdv(dir, ['questions', 'shippingCost']); assert.equal(q.code, 1, 'open points'); assert.match(q.out, /A build that followed the same rules gives a different answer for shippingCost\([^)]*\): recorded 1500, it gave 1000\. Either a rule leaves room for both, or the recorded answer is one the rules do not ask for\./);
});
test('built on a weak source it is PENDING and says NOT VERIFIED; a person cannot accept it yet; real answers from outside make it VERIFIED', () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_B);
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /^PENDING {2}shippingCost/m); assert.match(g.out, /NOT VERIFIED\. The code follows the written rules, but nothing outside the model says the rules are right/); assert.doesNotMatch(g.out, /^VERIFIED/m);
  assert.match(g.out, /a generator written for this from the documents \(no outside witness\): gen\.mjs, written for this/);
  assert.match(bare(dir).out, /ok {4}shippingCost\s+pending/); assert.match(rdv(dir, ['show']).out, /\[PENDING,[^\]]* \d+ recorded answers/);
  const early = rdv(dir, ['accept', 'shippingCost', '--by', 'Lane']); assert.equal(early.code, 1); assert.match(early.all, /cannot be declared working as expected yet: it stands as PENDING/); assert.match(early.all, /A word is a candidate when it has survived an adversarial pass \(rdv challenge shippingCost\), readers of its code as it is now have found nothing/);
  assert.equal(rdv(dir, ['accept', 'shippingCost']).code, 2, 'a declaration is made by a named person');
  const rows = [[4999, 'US', 500], [5000, 'US', 0], [5001, 'DE', 0], [1, 'CA', 1500], [77, 'us', 1500], [9999, '', 0]].map(([c, k, e]) => ({ args: [c, k], expected: e }));
  writeFileSync(join(dir, 'ratecard.json'), JSON.stringify(rows));
  const real = rdv(dir, ['lock', 'shippingCost', '--anchors', 'ratecard.json', '--cite', 'the 2025 printed rate card, p. 3']); assert.equal(real.code, 0, real.all);
  assert.match(real.out, /^VERIFIED {2}shippingCost/m); assert.match(real.out, /real answers from outside: the 2025 printed rate card, p\. 3 \(added after it was built\)/);
});

test('recording the same contract again voids nothing: the build stands', () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_B); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING/m);
  const again = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.txt']); assert.equal(again.code, 0, again.all); assert.match(again.out, /Nothing in it has changed, so its build and its adversarial passes stand/);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING/m);
  writeFileSync(join(dir, 'rules.txt'), readFileSync(join(dir, 'rules.txt'), 'utf8').replace('ships free', 'is shipped free')); const changed = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.txt']); assert.match(changed.out, /no longer stands/);
});
test('a build that no longer matches what is recorded is withdrawn: the word is a draft until it is built again', () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_B); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING/m);
  emit(1, GOOD_A.replace('return 0;', 'return 1;')); emit(2, GOOD_B.replace('return 0', 'return 1'));
  const again = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(again.code, 1); assert.match(again.out, /The earlier build of shippingCost no longer matches what is recorded/);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^DRAFT {2}shippingCost/m);
});
test('an input that splits the builds is kept whole and is a point; settled by a rule, the word stays pending: the rule was not clear enough to build from', () => {
  const { dir, settle } = splitPass(); settle('R2', 'R2 says every other country pays 1500 and none is not the text US.'); auditClean(dir);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING {2}shippingCost/m);
});
