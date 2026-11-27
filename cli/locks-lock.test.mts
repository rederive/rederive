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
import { RDV, project, NO_HOME, rdv, inputs, SHIP, SHIP_ROWS, lockShipping } from './locks.test.helpers.mts';
test('in development an answer is kept between runs and used only while the files look the same; a rescan works everything out again', () => {
  const dir = project({ 'src/fee.mjs': 'export function fee(n) { return n + 1; }\n' }); const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); git('init', '-q');
  const keep = (args: string[], env: Record<string, string> = {}) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', env: { ...process.env, REDERIVE_HOME: NO_HOME, RDV_KEEP: '1', CI: '', RDV_RESCAN: '', ...env } }); return { code: r.status, all: r.stdout + r.stderr }; };
  assert.equal(keep(['lock', 'src/fee.mjs', 'fee', '--inputs', inputs(dir, 'i.json', [[1], [2], [3], [4], [5], [6]])]).code, 0);
  const file = join(dir, 'src/fee.mjs'); const at = new Date('2026-01-02T03:04:05Z'); utimesSync(file, at, at);
  const saved = join(dir, '.rederive/cache/answers.json'); const answers = () => JSON.parse(readFileSync(saved, 'utf8'));
  assert.equal(keep(['locks', '--quiet']).code, 0); assert.equal(answers()['grade fee '].clean, true, 'a clean answer is kept'); assert.equal(readFileSync(join(dir, '.rederive/cache/.gitignore'), 'utf8'), '*\n', 'and is never committed');
  const written = statSync(saved).mtimeMs; assert.equal(keep(['locks', '--quiet']).code, 0); assert.equal(statSync(saved).mtimeMs, written, 'nothing changed, so nothing was worked out or written');
  // an ordinary edit is seen at once: the file was written at another moment
  writeFileSync(file, 'export function fee(n) { return n + 2; }\n'); const stop = keep(['locks', '--quiet']); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}fee/);
  assert.equal(answers()['grade fee '].clean, false); assert.equal(keep(['locks', '--quiet']).code, 1, 'an answer that found something wrong is never used again: it is worked out every time');
  // a file put back with the same size and the same moment is what the file system cannot tell apart, and what a rescan is for
  writeFileSync(file, 'export function fee(n) { return n + 1; }\n'); utimesSync(file, at, at); assert.equal(keep(['locks', '--quiet']).code, 0);
  writeFileSync(file, 'export function fee(n) { return n + 3; }\n'); utimesSync(file, at, at);
  assert.equal(keep(['locks', '--quiet']).code, 0, 'the kept answer stands: the file looks the same');
  const rescan = keep(['locks', '--quiet', '--rescan']); assert.equal(rescan.code, 1); assert.match(rescan.all, /STOP {2}fee/);
  writeFileSync(file, 'export function fee(n) { return n + 3; }\n'); utimesSync(file, at, at); assert.equal(keep(['locks', '--quiet'], { RDV_RESCAN: '1' }).code, 1, 'RDV_RESCAN=1 is a rescan'); assert.equal(keep(['locks', '--quiet'], { CI: 'true' }).code, 1, 'and so is any run where CI is set');
  assert.equal(keep(['locks', '--quiet'], { RDV_KEEP: '0' }).code, 1, 'and with keeping off nothing kept is used');
});
test('lock records the answers, writes a contract the strict validator accepts, and says what it does not claim', () => {
  const dir = project({ 'ship.mjs': SHIP });
  const r = lockShipping(dir);
  assert.equal(r.code, 0, r.all);
  assert.match(r.out, /LOCKED {2}shipping/);
  assert.match(r.out, /Nobody has checked that this behavior is right/);
  assert.match(r.out, /Held by: 8 recorded answers/);
  assert.doesNotMatch(r.all, /validator finding/);   // the unit is a valid SIR v0.5 family
  const sir = readFileSync(join(dir, '.rederive/units/shipping/sir/shipping.sir'), 'utf8');
  assert.match(sir, /^KIND FUNCTIONAL$/m); assert.match(sir, /CANONICAL-SHA256 [0-9a-f]{64}/);
  assert.equal(rdv(dir, ['locks']).code, 0);
  assert.match(readFileSync(join(dir, '.rederive/DICTIONARY.md'), 'utf8'), /shipping\(cents: i64, country: text\) -> i64/);
});

test('an edit that changes an answer is a STOP with was/now; relock records nothing without --accept and keeps the reason with it', () => {
  const dir = project({ 'ship.mjs': SHIP }); lockShipping(dir);
  writeFileSync(join(dir, 'ship.mjs'), SHIP.replace('>= 5000', '> 5000'));
  const stop = rdv(dir, ['locks']);
  assert.equal(stop.code, 1); assert.match(stop.out, /STOP {2}shipping in ship\.mjs/); assert.match(stop.out, /1 of 8 recorded answers changed/); assert.match(stop.out, /was {2}0\n\s+now {2}500/);
  const look = rdv(dir, ['relock', 'shipping']);
  assert.equal(look.code, 1); assert.match(look.out, /Nothing recorded\. Record it only if EVERY answer above changed because of what the person asked for/); assert.equal(rdv(dir, ['locks']).code, 1);
  const wordless = rdv(dir, ['relock', 'shipping', '--accept']); assert.equal(wordless.code, 2); assert.match(wordless.all, /needs --reason/); assert.equal(rdv(dir, ['locks']).code, 1, 'nothing was recorded without the person\'s words');
  const accept = rdv(dir, ['relock', 'shipping', '--accept', '--reason', 'free shipping now starts above 50 dollars']);
  assert.equal(accept.code, 0, accept.all); assert.match(accept.out, /Changed on purpose 1 time\(s\).*free shipping now starts above 50 dollars/);
  assert.equal(rdv(dir, ['locks']).code, 0);
});

test('a call whose answer depends on the order of a map\'s keys is recorded so that it reads back the same', () => {
  const dir = project({ 'first.mjs': 'export function firstKey(m) {\n  const keys = Object.keys(m);\n  if (keys.length === 0) return "";\n  return keys[0];\n}\n' });
  writeFileSync(join(dir, 'in.json'), JSON.stringify([[{ b: 1, a: 2 }], [{ a: 2, b: 1 }], [{}], [{ z: 1 }], [{ q: 1, p: 2, o: 3 }]]));
  const l = rdv(dir, ['lock', 'first.mjs', 'firstKey', '--inputs', 'in.json']); assert.equal(l.code, 0, l.all);
  const again = rdv(dir, ['locks']); assert.equal(again.code, 0, again.all); assert.match(rdv(dir, ['show', 'firstKey']).out, /depends on the order of a map's keys/);
});
test('an answer shaped like the driver\'s set-aside marker is graded like any other answer', () => {
  const SRC = 'export function sideOf(n) {\n  if (n < 0) return { __narrowed: "below" };\n  if (n === 0) return { __narrowed: "level" };\n  return { __narrowed: "above" };\n}\n';
  const dir = project({ 'side.mjs': SRC }); writeFileSync(join(dir, 'in.json'), JSON.stringify([[-2], [-1], [0], [1], [2], [77]]));
  const l = rdv(dir, ['lock', 'side.mjs', 'sideOf', '--inputs', 'in.json']); assert.equal(l.code, 0, l.all); assert.equal(rdv(dir, ['locks']).code, 0);
  writeFileSync(join(dir, 'side.mjs'), SRC.replace('"below"', '"under"'));
  const stop = rdv(dir, ['locks']); assert.equal(stop.code, 1, 'a changed reason is a changed answer, not a vector set aside'); assert.match(stop.out, /STOP {2}sideOf/); assert.match(stop.out, /2 of 6 recorded answers changed/);
});
test('a returned map shaped like a throw marker, held in the JavaScript form, reads back as the map it is', () => {
  const dir = project({ 'mark.mjs': 'export function markOf(s) {\n  if (s === "") return { __threw: "empty" };\n  if (s.length > 3) return { __throw: s };\n  return { __threw: s };\n}\n' });
  writeFileSync(join(dir, 'in.json'), JSON.stringify([['\ud800'], ['a\udc00'], [''], ['ok'], ['longer'], ['x']]));   // a lone surrogate has no language-neutral form
  const l = rdv(dir, ['lock', 'mark.mjs', 'markOf', '--inputs', 'in.json']); assert.equal(l.code, 0, l.all);
  const again = rdv(dir, ['locks']); assert.equal(again.code, 0, again.all);
});
test('a hand-edited answer file is a STOP, not a pass', () => {
  const dir = project({ 'ship.mjs': SHIP }); lockShipping(dir);
  const p = join(dir, '.rederive/units/shipping/oracles/shipping.json');
  writeFileSync(p, readFileSync(p, 'utf8').replace('"v": "500"', '"v": "501"'));
  const r = rdv(dir, ['locks']); assert.equal(r.code, 1); assert.match(r.out, /edited by hand/);
});

test('locks that could not notice a change are refused, each with its reason', () => {
  const dir = project({ 'm.mjs': `export function always() { return true; }\nexport function boom(n) { return n.a.b; }\nexport async function later(n) { return n; }\nclass Money { constructor(n) { this.cents = n; } }\nexport function when(n) { return { price: new Money(n) }; }\nexport function dice() { return Math.random(); }\n` });
  const rows = inputs(dir, 'in.json', [[1], [2], [3], [4], [5], [6]]);
  const refuse = (name: string, sig: string) => { const r = rdv(dir, ['lock', 'm.mjs', name, '--sig', sig, '--inputs', rows]); assert.equal(r.code, 1, r.all); assert.equal(existsSync(join(dir, '.rederive/units', name, 'lock.json')), false); return r.all; };
  assert.match(refuse('always', 'always(n: i64) -> bool'), /same answer for every input/);
  assert.match(refuse('boom', 'boom(n: i64) -> json'), /every input made it fail/);
  // (an async function is locked now: cli/first-run.test.mts)
  assert.match(refuse('when', 'when(n: i64) -> json'), /contains a Money object, which is not a plain value/);
  assert.match(refuse('dice', 'dice(n: i64) -> f64'), /randomness or outside state/);
});

test('a function that reads the clock is held on a frozen clock, and says so in the contract and the receipt', () => {
  const dir = project({ 'c.mjs': `export function stamp(n) { return n + ':' + Date.now(); }\n` });
  const r = rdv(dir, ['lock', 'c.mjs', 'stamp', '--sig', 'stamp(n: i64) -> text', '--inputs', inputs(dir, 'in.json', [[1], [2], [3], [4], [5]])]);
  assert.equal(r.code, 0, r.all); assert.match(r.out, /Reads the clock: held with the clock frozen at 2026-01-01T00:00:00\.000Z/);
  assert.match(readFileSync(join(dir, '.rederive/units/stamp/sir/stamp.sir'), 'utf8'), /^ENVELOPE with the clock frozen at/m);
  assert.equal(rdv(dir, ['locks']).code, 0);   // stable on every later run
});

test('dates cross the boundary as instants: a Date argument and a Date in the answer need no wrapper', () => {
  const dir = project({ 'd.mjs': `export function nextDay(d) { return { day: new Date(d.getTime() + 86400000), dow: d.getUTCDay() }; }\n` });
  const rows = ['2025-01-31T23:30:00.000Z', '2024-02-28T00:00:00.000Z', '2024-12-31T12:00:00.000Z', '2025-06-15T08:00:00.000Z', '1999-12-31T23:59:59.000Z'].map((t) => [{ $date: t }]);
  const r = rdv(dir, ['lock', 'd.mjs', 'nextDay', '--sig', 'next_day(d: json) -> json', '--inputs', inputs(dir, 'in.json', rows)]);
  assert.equal(r.code, 0, r.all); assert.match(r.out, /Dates: {3}date values go in and come out as instants/); assert.match(r.out, /"\$date":"2025-02-01T23:30:00\.000Z"/);
  writeFileSync(join(dir, 'd.mjs'), readFileSync(join(dir, 'd.mjs'), 'utf8').replace('86400000', '86400001'));
  assert.equal(rdv(dir, ['locks']).code, 1);
});

test('a function that changes an argument in place is recorded as {result, post} under KIND STATE', () => {
  const dir = project({ 's.mjs': `export function tally(totals, item) { totals[item.kind] = (totals[item.kind] ?? 0) + item.amount; }\nexport function two(a, b) { a.x = 1; b.y = 2; }\n` });
  const rows = [[{}, { kind: 'food', amount: 5 }], [{ food: 5 }, { kind: 'food', amount: 2 }], [{ food: 5 }, { kind: 'rent', amount: 900 }], [{ rent: 1 }, { kind: 'rent', amount: -1 }], [{}, { kind: '', amount: 0 }]];
  const r = rdv(dir, ['lock', 's.mjs', 'tally', '--sig', 'tally(totals: json, item: json) -> none', '--inputs', inputs(dir, 'in.json', rows)]);
  assert.equal(r.code, 0, r.all); assert.match(r.out, /Changes totals in place/);
  const sir = readFileSync(join(dir, '.rederive/units/tally/sir/tally.sir'), 'utf8'); assert.match(sir, /^KIND STATE$/m); assert.match(sir, /^STATE mutates totals$/m);
  writeFileSync(join(dir, 's.mjs'), readFileSync(join(dir, 's.mjs'), 'utf8').replace('+ item.amount', '- item.amount'));
  const stop = rdv(dir, ['locks', '--file', 's.mjs']); assert.equal(stop.code, 1); assert.match(stop.out, /STOP {2}tally/);
  const both = rdv(dir, ['lock', 's.mjs', 'two', '--sig', 'two(a: json, b: json) -> none', '--inputs', inputs(dir, 'in2.json', [[{}, {}], [{ a: 1 }, {}], [{}, { b: 2 }], [{ c: 1 }, { d: 1 }], [{ e: 1 }, { f: 1 }]])]);
  assert.equal(both.code, 1); assert.match(both.all, /changes more than one of its arguments in place \(a, b\)/);
});

test('a part is locked from the real calls its locked parent makes, for a function declaration and for an arrow export', () => {
  const dir = project({ 'p.mjs': `export function label(n) { return n < 0 ? 'owed' : n === 0 ? 'even' : 'ahead'; }\nexport const half = (n) => n / 2;\nexport function report(a, b) { return label(a - b) + ':' + half(a + b); }\n` });
  const rows = [[1, 2], [2, 1], [3, 3], [0, 0], [10, -10], [-4, 4], [7, 2], [100, 99]];
  assert.equal(rdv(dir, ['lock', 'p.mjs', 'report', '--sig', 'report(a: i64, b: i64) -> text', '--inputs', inputs(dir, 'in.json', rows)]).code, 0);
  const part = rdv(dir, ['lock', 'p.mjs', 'label', '--sig', 'label(n: i64) -> text', '--from', 'report']);
  assert.equal(part.code, 0, part.all); assert.match(part.out, /real call\(s\) seen while running report over its own recorded inputs/);
  const arrow = rdv(dir, ['lock', 'p.mjs', 'half', '--sig', 'half(n: i64) -> f64', '--from', 'report']);
  assert.equal(arrow.code, 0, arrow.all);
  assert.match(rdv(dir, ['dictionary']).out, /label\(n: i64\) -> text {3}\[LOCKED, \d+ recorded answers, catches \d+\/\d+ breaks, part of report\]/);
});

test('strength counts the deliberate breaks the lock catches and names the ones that slip past', () => {
  const dir = project({ 'ship.mjs': SHIP });
  rdv(dir, ['lock', 'ship.mjs', 'shipping', '--sig', 'shipping(cents: i64, country: text) -> i64', '--inputs', inputs(dir, 'weak.json', [[0, 'US'], [1, 'US'], [2, 'CA'], [3, 'CA'], [4, 'US']])]);
  const weak = rdv(dir, ['strength', 'shipping']);
  assert.match(weak.out, /STRENGTH {2}shipping {3}catches (\d+) of (\d+) deliberate breaks/); assert.match(weak.out, /Not caught/); assert.match(weak.out, /line 2: ">=" became ">"/);
  assert.equal(rdv(dir, ['lock-add', 'shipping', '--inputs', inputs(dir, 'more.json', SHIP_ROWS)]).code, 0);
  const strong = rdv(dir, ['strength', 'shipping']).out.match(/catches (\d+) of (\d+)/)!;
  assert.equal(strong[1], strong[2], 'every break is caught once the boundary inputs are added');
  assert.match(rdv(dir, ['receipt', 'shipping']).out, /Strength: catches \d+ of \d+ deliberate breaks\./);
});

test('TypeScript loads the way a bundler project expects: a tsconfig alias and an import with no extension', () => {
  const dir = project({
    'tsconfig.json': `{\n  // comments are allowed here\n  "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./src/*"] }, },\n}\n`,
    'src/lib/rate.ts': `export const RATE: number = 2;\n`,
    'src/lib/fee.ts': `import { RATE } from "@/lib/rate";\nimport { round } from "./round";\nexport const fee = (cents: number): number => round(cents * RATE / 100);\n`,
    'src/lib/round.ts': `export function round(n: number): number { return Math.round(n); }\n`,
  });
  const r = rdv(dir, ['lock', 'src/lib/fee.ts', 'fee', '--sig', 'fee(cents: i64) -> i64', '--inputs', inputs(dir, 'in.json', [[0], [1], [25], [49], [50], [1000]])]);
  assert.equal(r.code, 0, r.all); assert.equal(rdv(dir, ['locks']).code, 0);
});

test('the hook: the dictionary at session start, a STOP after an edit, a refused answer-file edit, and one duplicate-word notice', () => {
  const dir = project({ 'ship.mjs': SHIP }); lockShipping(dir);
  const start = rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: dir }));
  assert.equal(start.code, 0); assert.match(start.out, /Project dictionary: 1 word\(s\)/); assert.match(start.out, /Reuse before you write/);
  const edit = (file: string) => rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'PostToolUse', session_id: `t${dir}`, tool_input: { file_path: join(dir, file) } }));
  assert.equal(edit('ship.mjs').code, 0);   // unchanged behavior: silent
  writeFileSync(join(dir, 'ship.mjs'), SHIP.replace('1500', '1600'));
  const stop = edit('ship.mjs'); assert.equal(stop.code, 2); assert.match(stop.err, /STOP {2}shipping/); assert.match(stop.err, /If every changed answer is what the person asked for, record it with their own words/); assert.match(stop.err, /NOT explained by what they asked, do not record anything/);
  const forged = edit('.rederive/units/shipping/oracles/shipping.json'); assert.equal(forged.code, 2); assert.match(forged.err, /never edited by hand/);
  writeFileSync(join(dir, 'other.mjs'), `export const Shipping = (c) => c;\n`);
  const dup = edit('other.mjs'); assert.equal(dup.code, 2); assert.match(dup.err, /ALREADY IN THE DICTIONARY/);
  assert.equal(edit('other.mjs').code, 0);   // said once
});

test('the end-of-turn hook catches an edit made through the shell, says so once, and never loops', () => {
  const dir = project({ 'ship.mjs': SHIP }); lockShipping(dir);
  const stopHook = (active: boolean) => rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: dir, stop_hook_active: active }));
  assert.equal(stopHook(false).code, 0);   // nothing changed: silent
  writeFileSync(join(dir, 'ship.mjs'), SHIP.replace("'US'", "'CA'"));   // no Edit tool involved
  const first = stopHook(false); assert.equal(first.code, 2); assert.match(first.err, /Something held here changed during this turn and the change is not recorded/); assert.match(first.err, /do not ask again/);
  assert.equal(stopHook(true).code, 0);   // already told: the turn may end, the person decides
});

test('no signature is needed: the parameter names come from the source and a short call is filled in, not set aside', () => {
  const dir = project({ 'ship.mjs': SHIP });
  const r = rdv(dir, ['lock', 'ship.mjs', 'shipping', '--inputs', inputs(dir, 'in.json', [...SHIP_ROWS, [6000]])]);
  assert.equal(r.code, 0, r.all); assert.match(r.out, /Takes: {3}cents \(any JSON value\), country \(any JSON value\)/);
  assert.match(readFileSync(join(dir, '.rederive/units/shipping/sir/shipping.sir'), 'utf8'), /^SIG shipping\(cents: json, country: json\) -> json$/m);
  assert.match(r.out, /Held by: 9 recorded answers/); assert.doesNotMatch(r.out, /Not covered/);   // shipping(6000) with no country was recorded
  assert.doesNotMatch(r.all, /validator finding/);
});
