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
import { project, rdv, inputs, bare, MANY, GOOD_A, GOOD_B, staged, pendingWord, RULES, SIR_RULES } from './locks.test.helpers.mts';

test('logic in no word is counted; the shape of what a turn wrote is checked at its end without being asked, once', () => {
  const glue0 = `import { shippingCost } from './shippingCost.mjs';\nexport function total(cents, country) { return cents + shippingCost(cents, country); }\n`;
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'src/app.mjs': glue0, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "vibe" }\n' });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const stopHook = () => rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: dir }));
  assert.equal(rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: dir })).code, 0); assert.ok(!existsSync(join(dir, '.rederive/glue.json')), 'the starting point is kept out of the project');
  const first = stopHook(); assert.equal(first.code, 0, first.all);   // nothing was added since the session started
  writeFileSync(join(dir, 'src/app.mjs'), glue0 + `export function discount(cents, member) {\n  if (member && cents >= 10000) return Math.floor(cents * 0.15);\n  if (cents >= 20000) return cents * 0.05;\n  return member ? 250 : 0;\n}\n`);
  const g = rdv(dir, ['glue']); assert.equal(g.code, 0, g.all); assert.match(g.out, /Stated: \d+% of this project's decisions are in a word \(\d+ of \d+\); \d+ in 1 function\(s\) are in none\./); assert.match(g.out, /src\/app\.mjs:3 {2}discount/); assert.doesNotMatch(g.out, /shippingCost\.mjs/);
  assert.match(rdv(dir, ['status']).out, /Stated: \d+% of this project's decisions are in a word .*; \d+ in 1 function\(s\) are in none\. To see where: rdv glue/);
  // the product is what the project says it is: code kept beside it is not measured, and a language the measure cannot read is named
  mkdirSync(join(dir, 'experiments'), { recursive: true }); writeFileSync(join(dir, 'experiments/old.mjs'), `export function junk(a, b) {\n  if (a > b) return a * 2;\n  if (a < 0) return b - 1;\n  return a + b;\n}\n`); writeFileSync(join(dir, 'src/tool.py'), 'def f(a):\n    return a + 1 if a > 2 else 0\n');
  const wide = rdv(dir, ['glue']); assert.match(wide.out, /in 2 function\(s\) are in none/); assert.match(wide.out, /experiments\/old\.mjs/); assert.match(wide.out, /Not measured: 1 source file\(s\) in a language this measure does not read \(src\/tool\.py\)/);
  writeFileSync(join(dir, '.rederive/config.json'), '{ "mode": "vibe", "source": ["src/"] }\n');
  const scoped = rdv(dir, ['glue']); assert.match(scoped.out, /in 1 function\(s\) are in none/); assert.doesNotMatch(scoped.out, /experiments\/old\.mjs/); assert.match(scoped.out, /Not measured: 1 source file/);
  writeFileSync(join(dir, '.rederive/config.json'), '{ "mode": "vibe", "source": ["src/"], "notSource": ["src/tool.py"] }\n'); assert.doesNotMatch(rdv(dir, ['glue']).out, /Not measured/);
  const told = stopHook(); assert.equal(told.code, 2); assert.match(told.err, /^SHAPE {2}This turn left code that needs another look/); assert.match(told.err, /1 small function\(s\) that decide something and are held by nothing:\n {4}src\/app\.mjs:3 {2}discount {3}decides \d+ and calculates \d+, and is not a held word/); assert.match(told.err, /make it a word: its own file, a contract, recorded answers/);
  assert.equal(stopHook().code, 0, 'said once');
  // a helper that a word's own file keeps to itself is how the word is written, not glue; something that file exports and nobody holds is glue
  writeFileSync(join(dir, 'src/shippingCost.mjs'), `const FREE_FROM = 5000;\nfunction isFree(cents) { return cents >= FREE_FROM && cents > -1; }\nexport function shippingCost(cents, country) {\n  if (isFree(cents)) return 0;\n  if (country === "US") return 500;\n  return 1500;\n}\nexport function surcharge(cents) { if (cents < 0) return 0; return cents > 90000 ? cents * 0.02 : cents > 50000 ? 250 : 0; }\n`);
  const own = rdv(dir, ['glue']); assert.doesNotMatch(own.out, /isFree/); assert.match(own.out, /src\/shippingCost\.mjs:8 {2}surcharge/);
  const helper = stopHook(); assert.equal(helper.code, 2); assert.match(helper.err, /surcharge/); assert.doesNotMatch(helper.err, /isFree/);
  // a function that decides a lot and calls the project's own functions fits none of the shapes, and is named with why
  writeFileSync(join(dir, 'src/app.mjs'), glue0 + `export function checkout(o) {\n  if (!o) return 0; if (o.vip && o.cents > 5) return total(o.cents, o.country) - discountFor(o);\n  if (o.rush || o.gift) return total(o.cents, o.country) + 900; if (o.hold) return 0; if (o.b2b) return 1; if (o.x && o.y) return 2;\n  return total(o.cents, o.country);\n}\nexport function discountFor(o) { return o.vip ? 1 : 0; }\n`);
  const shape = stopHook(); assert.equal(shape.code, 2); assert.match(shape.err, /1 function\(s\) that fit none of the three shapes:\n {4}src\/app\.mjs:3 {2}checkout {3}decides \d+ things in one function/); assert.match(shape.err, /A function does one of three things/);
  assert.match(rdv(dir, ['status']).out, /Shape: 1 of the \d+ function\(s\) outside the dictionary fit none of the three shapes/); assert.equal(stopHook().code, 0, 'each function is brought up once');
});

test('the shape check: a function decides, composes, or touches the outside, and one that does two of these fits none', () => {
  const app = `import { shippingCost } from './shippingCost.mjs';
export function isBulk(cents) { return cents > 90000; }
export function discount(cents) { return isBulk(cents) ? 250 : 0; }
export const total = seq(shippingCost, discount);
export function show(line) { console.log(line); }
export function tangled(order) {
  if (!order) return 0;
  let t = order.cents + shippingCost(order.cents, order.country) - discount(order.cents);
  if (order.rush && t > 100) t += 900;
  return t;
}
export function sprawling(a, b, c) {
  if (a > 1) return 1; if (b > 2) return 2; if (c > 3) return 3; if (a < 0) return 4; if (b < 0) return 5; if (c < 0) return 6; if (a === b) return 7;
  return 8;
}
export function chatty(order) { if (order.cents > 100 && order.country === 'US') { console.log('big'); } return order.cents > 100 ? 1 : 0; }
if (process.argv[2] === 'run' && process.argv[3] !== 'quiet') show(String(tangled({ cents: 100, country: 'US' })));
`;
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'src/app.mjs': app, 'test/old.mjs': 'export function t(a) { if (a > 1) return 1; if (a > 2) return 2; return a > 3 && a < 9 ? 3 : 4; }\n' });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const s = rdv(dir, ['glue', '--shape']); assert.equal(s.code, 1, s.all);
  assert.match(s.out, /Shape: 8 function\(s\) outside the dictionary \(and 1 inside it, not judged here\)\. 4 fit: 1 that decide, 2 that compose \(1 written as a list of words\), 1 at the edge\. 4 do not\./);
  assert.match(s.out, /decides too much \(1\)[^\n]*\n[^\n]*\n\s+7\s+0\s+-\s+src\/app\.mjs:\d+ {2}sprawling/); assert.match(s.out, /decides and composes \(1\)[^\n]*\n[^\n]*\n\s+\d\s+2\s+-\s+src\/app\.mjs:\d+ {2}tangled/);
  assert.match(s.out, /mixes the outside with logic \(1\)[^\n]*\n[^\n]*\n\s+\d\s+0\s+console\s+src\/app\.mjs:\d+ {2}chatty/); assert.match(s.out, /logic at the top of a file \(1\)/); assert.doesNotMatch(s.out, /test\/old\.mjs|shippingCost\.mjs/);
  assert.equal(rdv(dir, ['glue', '--shape', '--max', '7']).out.includes('sprawling'), false, 'the ceiling is adjustable');
});

test('v0.6 named types: declared once, referred to by name, carried in each unit; a record is exact; a changed type stops every word that uses it', () => {
  const TYPE = 'TYPE Order = record[cents: i64, country: text,\n  note: text | none]\n  CITED document the shop\'s order form\n';
  const contract = (name: string) => `SIG ${name}(o: Order) -> i64\nENVELOPE any order.\nR1 An order of 5000 cents or more costs 0 to ship; otherwise 500 to the US and 1500 elsewhere.\n`;
  const src = (name: string) => `export function ${name}(o) { return o.cents >= 5000 ? 0 : o.country === 'US' ? 500 : 1500; }\n`;
  const dir = project({ 'defs/shop.def.sir': TYPE, 'src/shipFor.mjs': src('shipFor'), 'src/shipAgain.mjs': src('shipAgain'), 'a.sir': contract('ship_for'), 'b.sir': contract('ship_again') });
  const orders = MANY.map(([cents, country]) => [{ cents, country, note: null }]);
  const rows = [...orders, [{ cents: 100, country: 'US' }], [{ cents: 100, country: 'US', note: 'x', gift: true }]];   // one with a field missing, one with a field too many
  const a = rdv(dir, ['lock', 'src/shipFor.mjs', 'shipFor', '--rules', 'a.sir', '--inputs', inputs(dir, 'in.json', rows)]); assert.equal(a.code, 0, a.all);
  assert.match(a.out, /Takes: {3}o \(Order\)/); assert.match(a.out, /Types: {3}Order, declared under defs\//);
  assert.match(a.out, /Outside its types: 2 recorded call\(s\) do not fit the signature and are held for JavaScript only \(1: record is missing note; 1: record has gift, which its type does not declare\)|Outside its types: 2 recorded call\(s\)[^\n]*record has gift[^\n]*record is missing note/);
  const sir = readFileSync(join(dir, '.rederive/units/ship_for/sir/ship_for.sir'), 'utf8');
  assert.match(sir, /^TYPE Order = record\[cents: i64, country: text, note: text \| none\]\nSIG ship_for\(o: Order\) -> i64$/m, 'the unit carries the declaration, and its SIG keeps the name');
  assert.match(JSON.parse(readFileSync(join(dir, '.rederive/units/ship_for/oracles/ship_for.json'), 'utf8')).sig, /^ship_for\(o: record\[cents: i64, country: text, note: text \| none\]\) -> i64$/, 'the answers are encoded under the type written out');
  assert.equal(rdv(dir, ['lock', 'src/shipAgain.mjs', 'shipAgain', '--rules', 'b.sir', '--inputs', 'in.json']).code, 0);
  assert.match(rdv(dir, ['show']).out, /shipFor\(o: Order\) -> i64/); assert.equal(rdv(dir, ['status']).code, 0);
  const t = rdv(dir, ['types']); assert.equal(t.code, 0, t.all); assert.match(t.out, /^Order {3}a record of 3 field\(s\) {3}defs\/shop\.def\.sir\n {4}from: document, the shop's order form\n {4}cents: i64, country: text, note: text \| none\n {4}used by 2 word\(s\): shipAgain, shipFor$/m);
  // the shape changes: one edit, and both words that use it stop
  writeFileSync(join(dir, 'defs/shop.def.sir'), TYPE.replace('note: text | none]', 'note: text | none, gift: bool]'));
  const st = rdv(dir, ['status']); assert.equal(st.code, 1);
  assert.match(st.out, /TYPE Order: has changed \(defs\/shop\.def\.sir\)\. 2 word\(s\) use it and are stopped until each is recorded again under the new definition:\n {2}shipAgain, shipFor/);
  assert.match(rdv(dir, ['types']).out, /CHANGED since 2 of them were recorded: shipAgain, shipFor/);
  // recording again under the new shape is where the cost of the change shows: none of the recorded orders has the new field
  const again = rdv(dir, ['lock', 'shipFor', '--rules', 'a.sir']); assert.equal(again.code, 1); assert.match(again.all, /Under that SIG only \d+ of \d+ recorded inputs fit its types \(record is missing gift\)/);
  writeFileSync(join(dir, 'defs/shop.def.sir'), TYPE); assert.equal(rdv(dir, ['status']).code, 0, 'the declaration as it was: nothing is stopped');
});

test('a held word written in Rust by hand is found: right after the command that wrote it, once, and not when the word has a graded port', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "full" }\n' });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const after = (cmd: string) => rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Bash', cwd: dir, tool_input: { command: cmd } }));
  assert.equal(after('cat > rust/src/main.rs').code, 0, 'no Rust yet');
  mkdirSync(join(dir, 'rust/src'), { recursive: true }); writeFileSync(join(dir, 'rust/src/main.rs'), 'fn main() { println!("{}", total(1)); }\nfn total(c: i64) -> i64 { c }\n');
  assert.equal(after('cat > rust/src/main.rs').code, 0, 'Rust that is not a word is the agent\'s to write');
  writeFileSync(join(dir, 'rust/src/words.rs'), 'pub fn shipping_cost(cents: i64, country: &str) -> i64 {\n    if cents >= 5000 { 0 } else if country == "US" { 500 } else { 1500 }\n}\n');
  const hit = after('cat > rust/src/words.rs'); assert.equal(hit.code, 2); assert.match(hit.err, /^HAND PORT {2}1 of this project's words has been written in Rust by hand:\n {4}shippingCost {2}rust\/src\/words\.rs/); assert.match(hit.err, /rdv port <name> --lang rust/); assert.match(hit.err, /Take the hand-written versions out/);
  assert.equal(after('cargo build').code, 0, 'said once');
  assert.equal(rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'Stop', cwd: dir })).code, 0, 'and not again at the end of the turn');
  // a word with a graded port may appear in the project's Rust
  const lockPath = join(dir, '.rederive/units/shipping_cost/lock.json'); const l = JSON.parse(readFileSync(lockPath, 'utf8')); writeFileSync(lockPath, JSON.stringify({ ...l, ports: { rust: { verified: true, at: '2026-11-12', agreed: 2, builders: 2, heldBack: 9 } } }));
  writeFileSync(join(dir, 'rust/src/more.rs'), 'pub fn shipping_cost(cents: i64, country: &str) -> i64 { 0 }\n'); assert.equal(after('cat > rust/src/more.rs').code, 0);
});

test('a call is recorded under the arguments it was run on: an argument that is itself a tag-shaped map is held as that map, not as the value the tag stands for', () => {
  const dir = project({ 'k.mjs': 'export function keysOf(v) { return v === null || typeof v !== "object" ? "not a map" : Object.keys(v).join(","); }\n' });
  // in an inputs file a literal map that looks like a tag is written escaped ({__t: obj, v: <the map>}); the function receives the map
  const rows = [[{ __t: 'obj', v: { __t: 'num', v: 'NaN' } }], [{ __t: 'obj', v: { __throw: 'x' } }], [{ a: 1, b: 2 }], [{ __t: 'num', v: 'NaN' }], [7]];
  const l = rdv(dir, ['lock', 'k.mjs', 'keysOf', '--sig', 'keys_of(v: json) -> text', '--inputs', inputs(dir, 'in.json', rows)]); assert.equal(l.code, 0, l.all);
  assert.match(l.out, /Outside its types: 2 recorded call\(s\) .*an argument is a reserved shape/); assert.match(l.out, /Now: {5}still matches\./);
  const now = bare(dir); assert.equal(now.code, 0, now.all); assert.match(now.out, /ok {4}keysOf/, 'it matches its own recorded answers: each call is replayed with the arguments it was recorded from');
});
test('a word that only reads a list with a hole is not recorded as changing it, and an untyped SIG keeps the argument names its rules use', () => {
  const dir = project({ 'h.mjs': 'export const count = (m) => (xs, tag) => xs.length + tag.length;\nexport const lengthOf = count(1);\n',
    'h.sir': 'SIG length_of(items: json, label: json) -> json\nENVELOPE any list and any text.\nR1 The answer is the length of items plus the length of label.\n' });
  // the second row is a list with a real hole, as rdv's input form writes one
  const rows = [[[1, 2, 3], 'ab'], [{ __t: 'sparse', length: 3, entries: [[0, 1], [2, 3]] }, ''], [[], 'x'], [[null], 'xy'], [['a', 'b'], 'abc'], [[[1]], 'q'], [[0, 0, 0, 0], ''], [[true], 'yes']];
  const l = rdv(dir, ['lock', 'h.mjs', 'lengthOf', '--rules', 'h.sir', '--inputs', inputs(dir, 'in.json', rows)]); assert.equal(l.code, 0, l.all);
  const sir = readFileSync(join(dir, '.rederive/units/length_of/sir/length_of.sir'), 'utf8'); assert.match(sir, /^KIND FUNCTIONAL$/m); assert.doesNotMatch(sir, /^STATE /m);
  assert.match(sir, /^SIG length_of\(items: json, label: json\) -> json$/m, 'the names are the author\'s, not arg1 and arg2'); assert.match(l.out, /Takes: {3}items \(any JSON value\), label \(any JSON value\)/);
  assert.equal(bare(dir).code, 0);
});
test('a definition says where it comes from or it is refused; an assumption is allowed, named as one, and listed', () => {
  const contract = 'SIG ship_for(o: Order) -> i64\nENVELOPE any order.\nR1 An order of 5000 cents or more costs 0 to ship; otherwise 500 to the US and 1500 elsewhere.\n';
  const src = 'export function shipFor(o) { return o.cents >= 5000 ? 0 : o.country === "US" ? 500 : 1500; }\n';
  const orders = MANY.map(([cents, country]) => [{ cents, country }]);
  const lockIt = (dir: string) => rdv(dir, ['lock', 'src/shipFor.mjs', 'shipFor', '--rules', 'a.sir', '--inputs', inputs(dir, 'in.json', orders)]);
  // no citation: refused, with what to write
  const bare = project({ 'defs/shop.def.sir': 'TYPE Order = record[cents: i64, country: text]\n', 'src/shipFor.mjs': src, 'a.sir': contract });
  const no = lockIt(bare); assert.notEqual(no.code, 0); assert.match(no.all, /defs\/shop\.def\.sir: Order has no CITED line\. Say where it comes from: CITED <spec \| package \| document \| decision \| assumption> <where>/);
  // a kind of source that does not exist, and a citation with nothing in it
  writeFileSync(join(bare, 'defs/shop.def.sir'), 'TYPE Order = record[cents: i64, country: text]\n  CITED vibes it felt right\n'); assert.match(lockIt(bare).all, /Order is cited as "vibes", which is not a kind of source/);
  writeFileSync(join(bare, 'defs/shop.def.sir'), 'TYPE Order = record[cents: i64, country: text]\n  CITED document\n'); assert.match(lockIt(bare).all, /Order is cited as document with nothing after it/);
  // the old folder is not read silently
  const old = project({ 'types/shop.sir': 'TYPE Order = record[cents: i64, country: text]\n', 'src/shipFor.mjs': src, 'a.sir': contract });
  assert.match(lockIt(old).all, /types\/ is no longer read\. A shared definition lives in defs\/<name>\.def\.sir and says where it comes from/);
  // cited as an assumption: it works, the receipt says so, and rdv defs lists it
  const dir = project({ 'defs/shop.def.sir': 'TYPE Order = record[cents: i64, country: text]\n  CITED assumption coding agent 2026-11-13: an order is what the checkout sends\nTYPE Unused = i64\n  CITED spec ISO 4217, minor units\n', 'src/shipFor.mjs': src, 'a.sir': contract });
  const ok = lockIt(dir); assert.equal(ok.code, 0, ok.all);
  assert.match(ok.out, /Types: {3}Order, declared under defs\/\. A change to one stops this word until it is recorded again\.\n {4}Order comes from: assumption, coding agent 2026-11-13: an order is what the checkout sends\n {4}Assumed, and confirmed by nobody outside the model: Order\./);
  const d = rdv(dir, ['defs']); assert.equal(d.code, 0, d.all); assert.match(d.out, /Order {3}a record of 2 field\(s\) {3}defs\/shop\.def\.sir\n {4}from: assumption, coding agent 2026-11-13: an order is what the checkout sends/); assert.match(d.out, /used by 1 word\(s\): shipFor/);
  assert.match(d.out, /2 definition\(s\): 1 spec, 0 package, 0 document, 0 decision, 1 assumption\./); assert.match(d.out, /Assumed, and confirmed by nobody outside the model \(1\): Order/);
  // confirming it is a change of citation, not of the shape: nothing stops
  writeFileSync(join(dir, 'defs/shop.def.sir'), readFileSync(join(dir, 'defs/shop.def.sir'), 'utf8').replace('CITED assumption coding agent 2026-11-13: an order is what the checkout sends', 'CITED decision the shop owner 2026-11-14: an order is cents and a country'));
  assert.equal(rdv(dir, ['status']).code, 0); assert.doesNotMatch(rdv(dir, ['defs']).out, /Assumed, and confirmed by nobody/); assert.match(rdv(dir, ['show', 'shipFor']).out, /Order comes from: decision, the shop owner 2026-11-14/);
});
test('a citation carries the fingerprint of what was cited: a document or a package that later changes is named, and re-stamped only by name', () => {
  const contract = 'SIG ship_for(o: Order) -> i64\nENVELOPE any order.\nR1 An order of 5000 cents or more costs 0 to ship; otherwise 500 to the US and 1500 elsewhere.\n';
  const src = 'export function shipFor(o) { return o.cents >= 5000 ? 0 : o.country === "US" ? 500 : 1500; }\n';
  const dir = project({ 'docs/ORDERS.md': '# Orders\nAn order is cents and a country.\n', 'src/shipFor.mjs': src, 'a.sir': contract,
    'node_modules/clamper/package.json': '{ "name": "clamper", "version": "1.2.3" }\n', 'package-lock.json': '{ "packages": { "node_modules/clamper": { "version": "1.2.3", "integrity": "sha512-AAA" } } }\n',
    'defs/shop.def.sir': 'TYPE Order = record[cents: i64, country: text]\n  CITED document docs/ORDERS.md, section "Orders"\nPINNED LIMITS: list[i64] = [0, 5000]\n  CITED package clamper@1.2.3, its default range\nTYPE Sku = text\n  CITED spec GS1 General Specifications, 3.3\nTYPE Note = text\n  CITED document the whiteboard in the back office\n' });
  const lockIt = () => rdv(dir, ['lock', 'src/shipFor.mjs', 'shipFor', '--rules', 'a.sir', '--inputs', inputs(dir, 'in.json', MANY.map(([cents, country]) => [{ cents, country }]))]);
  // a source that is here and has no fingerprint: refused, with the command
  const no = lockIt(); assert.notEqual(no.code, 0); assert.match(no.all, /defs\/shop\.def\.sir: Order is cited from docs\/ORDERS\.md, which is here and can be fingerprinted, and has no AS-OF line\. Run: rdv defs --stamp/);
  const st = rdv(dir, ['defs', '--stamp']); assert.equal(st.code, 0, st.all); assert.match(st.out, /Order: cited from docs\/ORDERS\.md as of sha256:[0-9a-f]{20}/); assert.match(st.out, /LIMITS: cited from clamper as of npm:1\.2\.3 sha512-AAA/); assert.match(st.out, /2 definition\(s\) stamped/);
  const file = () => readFileSync(join(dir, 'defs/shop.def.sir'), 'utf8');
  assert.match(file(), /CITED document docs\/ORDERS\.md, section "Orders"\n {2}AS-OF sha256:[0-9a-f]{64} \d{4}-\d\d-\d\d\nPINNED/); assert.match(file(), /CITED package clamper@1\.2\.3, its default range\n {2}AS-OF npm:1\.2\.3 sha512-AAA \d{4}-\d\d-\d\d\n/);
  assert.doesNotMatch(file(), /GS1 General Specifications, 3\.3\n {2}AS-OF/, 'a spec named by title, and a document that is not a file here, have nothing to fingerprint'); assert.match(rdv(dir, ['defs', '--stamp']).out, /Every cited source that can be fingerprinted already is/);
  assert.equal(lockIt().code, 0); const d = rdv(dir, ['defs']); assert.equal(d.code, 0, d.all); assert.match(d.out, /as of sha256:[0-9a-f]+…?[^\n]*: docs\/ORDERS\.md has not changed since it was cited/);
  // the document is edited: the definition cited from the old one is named; the word that uses it is not stopped
  writeFileSync(join(dir, 'docs/ORDERS.md'), '# Orders\nAn order is cents, a country and a gift flag.\n');
  const moved = rdv(dir, ['defs']); assert.equal(moved.code, 1); assert.match(moved.out, /CHANGED SOURCE: docs\/ORDERS\.md is no longer what was cited/); assert.match(moved.out, /if Order still follows it: rdv defs --restamp Order/); assert.match(moved.out, /Cited from something that has since changed \(1\): Order/);
  assert.equal(rdv(dir, ['status']).code, 0, 'the shape has not changed, so nothing is stopped');
  // the package is upgraded
  writeFileSync(join(dir, 'node_modules/clamper/package.json'), '{ "name": "clamper", "version": "2.0.0" }\n'); assert.match(rdv(dir, ['defs']).out, /Cited from something that has since changed \(2\): Order, LIMITS/);
  // re-stamped one at a time, by name
  const before = file(); assert.match(rdv(dir, ['defs', '--restamp', 'Nope']).all, /no definition is called Nope/); const re = rdv(dir, ['defs', '--restamp', 'Order']); assert.equal(re.code, 0, re.all); assert.match(re.out, /1 definition\(s\) re-stamped/);
  assert.notEqual(file(), before); assert.equal((file().match(/AS-OF/g) ?? []).length, 2, 'the old fingerprint is replaced, not added to'); assert.match(rdv(dir, ['defs']).out, /Cited from something that has since changed \(1\): LIMITS/);
});
test('audit, the round trip: readers get only the code (and what it calls), a differ gets only the contract and the readings, and every difference becomes a point', () => {
  const dir = project({ 'src/parts.mjs': 'export const free = (cents) => cents >= 5000;\n', 'src/shippingCost.mjs': 'import { free } from "./parts.mjs";\nexport function shippingCost(cents, country) {\n  if (free(cents)) return 0;\n  if (country === "US") return 500;\n  if (country.startsWith("X")) return 0;\n  return 1500;\n}\n', 'rules.sir': SIR_RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const a = join(dir, '.rederive/units/shipping_cost/audit');
  assert.match(rdv(dir, ['audit', 'shippingCost', '--grade']).all, /Nothing is staged for an audit/);
  const st = rdv(dir, ['audit', 'shippingCost']); assert.equal(st.code, 0, st.all); assert.match(st.out, /staged for 2 reader\(s\) who see only src\/shippingCost\.mjs, never its contract or its recorded answers/);
  // a reader's room: the code, what it calls, the signature — and nothing of the contract or the answers
  const room = readdirSync(join(a, 'reader-1')).sort(); assert.deepEqual(room, ['BRIEF.md', 'called-1-parts.mjs', 'code.mjs', 'signature.txt']);
  assert.doesNotMatch(readFileSync(join(a, 'reader-1/signature.txt'), 'utf8'), /R1|ships free/); assert.match(readFileSync(join(a, 'reader-1/BRIEF.md'), 'utf8'), /Describe what the code DOES, not what it was probably meant to do/); assert.match(readFileSync(join(a, 'reader-1/BRIEF.md'), 'utf8'), /reader-1\/called-1-parts\.mjs/, 'the brief names each file in full: a reader that can only open a path cannot list a folder');
  assert.match(rdv(dir, ['audit', 'shippingCost', '--diff']).all, /No reader has written a reading yet/);
  writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise a country beginning with X answers 0.\nR4 Otherwise 1500.\n');
  const df = rdv(dir, ['audit', 'shippingCost', '--diff']); assert.equal(df.code, 0, df.all); assert.deepEqual(readdirSync(join(a, 'diff')).sort(), ['contract.sir', 'reading-1.sir'], 'the differ has the contract and the readings, not the code');
  assert.match(readFileSync(join(a, 'diff/contract.sir'), 'utf8'), /^R1 /m); assert.doesNotMatch(readFileSync(join(a, 'diff/contract.sir'), 'utf8'), /^ORACLE /m);
  assert.match(rdv(dir, ['audit', 'shippingCost', '--grade']).all, /The differ has not written/);
  writeFileSync(join(a, 'differences.txt'), 'the X thing looks odd\n'); assert.match(rdv(dir, ['audit', 'shippingCost', '--grade']).all, /1 line\(s\) that are not a difference/);
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: a country beginning with X below 5000 is 1500 by R2, and reading 1 says 0.\nINPUT: [100, "XK"]\nEXPECT: 1500\nDISAGREE: reading 1 seems to say US pays 1500, and R2 says 500.\nINPUT: [100, "US"]\nEXPECT: 500\nCODE-ONLY: reading 1 says a country that is not text is refused.\nINPUT: [100, null]\n');
  const g = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(g.code, 1, g.all); assert.match(g.out, /the contract and the code part in 2 place\(s\):\n {4}DISAGREE: a country beginning with X/);
  // a difference that carries a case is run, not argued: the one the code does not bear out is dropped, the others say what the code answered
  assert.match(g.out, /1 claimed difference\(s\) were run and the code answers as the contract says, so they are not differences:\n {4}reading 1 seems to say US pays 1500/); assert.match(g.out, /Run on \[100,"XK"\], the code answers 0; the contract was read as answering 1500\./); assert.match(g.out, /CODE-ONLY: reading 1 says a country that is not text is refused\. Run on \[100,null\], the code refuses \(/);
  { const au = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')).audits; assert.equal(au.length, 1); assert.deepEqual([au[0].claimed, au[0].ran, au[0].notBorneOut, au[0].differences, au[0].clean], [3, 3, 1, 2, false]); }
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: x\nEXPECT: 5\n'); assert.match(rdv(dir, ['audit', 'shippingCost', '--grade']).all, /1 line\(s\) that are not a difference/);
  // (covered below) a case that is not JSON leaves the difference standing, unrun assert.match(g.out, /A CODE-ONLY difference that is an accident is a bug: fix the code/);
  const q = rdv(dir, ['questions', 'shippingCost']); assert.equal(q.code, 1); assert.match(q.out, /\(audit, round 1\) The contract and the code say different things: a country beginning with X/);
  // the code is put right: what was read is no longer what is here, so the audit is staged again, and a clean one says so
  writeFileSync(join(dir, 'src/shippingCost.mjs'), readFileSync(join(dir, 'src/shippingCost.mjs'), 'utf8').replace('  if (country.startsWith("X")) return 0;\n', ''));
  assert.match(rdv(dir, ['audit', 'shippingCost', '--grade']).all, /has been edited since its readers were staged/);
  assert.equal(rdv(dir, ['audit', 'shippingCost', '--n', '1']).code, 0); writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n'); assert.equal(rdv(dir, ['audit', 'shippingCost', '--diff']).code, 0);
  // an answer too long to write down can be compared with another call's: the contract says the two are the same, or different
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: reading 1 says CA and DE pay different rates.\nINPUT: [100, "CA"]\nSAME-AS: [100, "DE"]\nDISAGREE: reading 1 says 4999 and 5000 pay the same.\nINPUT: [4999, "CA"]\nDIFFERENT-FROM: [5000, "CA"]\nDISAGREE: reading 1 says US and CA pay the same.\nINPUT: [100, "US"]\nSAME-AS: [100, "CA"]\n');
  { const sm = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(sm.code, 1, sm.all); assert.match(sm.out, /2 claimed difference\(s\) were run and the code answers as the contract says/); assert.match(sm.out, /part in 1 place\(s\):\n {4}DISAGREE: reading 1 says US and CA pay the same\. Run on \[100,"US"\] and on \[100,"CA"\], the code gives two different answers; the contract was read as giving the same\./); }
  assert.equal(rdv(dir, ['audit', 'shippingCost', '--n', '1']).code, 0); writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n'); assert.equal(rdv(dir, ['audit', 'shippingCost', '--diff']).code, 0);
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: something about nesting.\nINPUT: [[[1, "US"]\nEXPECT-THROW\n'); { const bad = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(bad.code, 1, bad.all); assert.match(bad.out, /part in 1 place\(s\):\n {4}DISAGREE: something about nesting\. \(A case was given for this, but it is not a JSON list of arguments, so it was not run\.\)/); }
  assert.equal(rdv(dir, ['audit', 'shippingCost', '--n', '1']).code, 0); writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n'); assert.equal(rdv(dir, ['audit', 'shippingCost', '--diff']).code, 0);
  writeFileSync(join(a, 'differences.txt'), 'NONE\n'); const clean = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(clean.code, 0, clean.all); assert.match(clean.out, /the differ found nothing the contract does not say and nothing the contract says that the code does not do/);
});
test('audit: a case with no answer from the contract is judged by the independent builds; one with an EXPECT is judged as before, and the receipt says which ground cleared a difference', () => {
  const { dir, emit } = pendingWord(3); const u = join(dir, '.rederive/units/shipping_cost'); const a = join(u, 'audit');
  // three builds that give every recorded answer; the second answers a country nobody recorded (QQ) in its own way
  emit(1, GOOD_A); emit(2, GOOD_A.replace('  return 1500;', '  if (country === "QQ") return 9;\n  return 1500;')); emit(3, GOOD_B); { const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all); }
  const stage = () => { assert.equal(rdv(dir, ['audit', 'shippingCost', '--n', '1']).code, 0); writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n'); assert.equal(rdv(dir, ['audit', 'shippingCost', '--diff']).code, 0); };
  const lock = () => JSON.parse(readFileSync(join(u, 'lock.json'), 'utf8')); const WEAKER = /Of the claimed difference\(s\) its last audit ran and set aside, (\d+) were set aside because the code answers as the (\d+) independent builds do on that input\. No answer written out from the contract was checked for them: this is agreement among builds made from the same rules, which is weaker than a checked answer\./;
  stage();
  writeFileSync(join(a, 'differences.txt'), 'CODE-ONLY: a negative amount answers 500 for US and no rule says so.\nINPUT: [-1, "US"]\nCODE-ONLY: the country QQ.\nINPUT: [100, "QQ"]\nDISAGREE: R1 says 0 at 5000 and the reading says 500.\nINPUT: [5000, "US"]\nEXPECT: 0\nDISAGREE: reading 1 says CA pays 1500 and the rules say 500.\nINPUT: [100, "CA"]\nEXPECT: 500\n');
  const g = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(g.code, 1, g.all);
  // cleared by agreement with the builds, and said to be: never in the words used for an answer that was checked
  assert.match(g.out, /1 claimed difference\(s\) had no answer from the contract to check\. They were run, and the code answers as the independent builds do on this input \(3 builds, made from the contract alone, which answer alike\), so they are not kept as differences\. That is agreement with the builds, not a checked answer:\n {4}a negative amount answers 500 for US and no rule says so\. Run on \[-1,"US"\], the code answers 500, as the 3 independent builds do on this input/);
  // an EXPECT is judged as it always was: the code's answer against the written one, whatever the builds answer
  assert.match(g.out, /1 claimed difference\(s\) were run and the code answers as the contract says, so they are not differences:\n {4}R1 says 0 at 5000 and the reading says 500\. Run on \[5000,"US"\], the code answers 0; the contract was read as answering 0\./);
  assert.match(g.out, /DISAGREE: reading 1 says CA pays 1500 and the rules say 500\. Run on \[100,"CA"\], the code answers 1500; the contract was read as answering 500\./);
  // builds that do not answer alike: the contract does not settle the case, and it stands as a point
  assert.match(g.out, /part in 2 place\(s\):\n {4}CODE-ONLY: the country QQ\. Run on \[100,"QQ"\], the code answers 1500; the 3 independent builds, made from the contract alone, do not answer alike \(builder 1 answers 1500; builder 2 answers 9; builder 3 answers 1500\), so the contrac…\n/);
  assert.match(rdv(dir, ['questions', 'shippingCost']).out, /\(audit, round 1\) The code does something no rule states: the country QQ\. Run on \[100,"QQ"\], the code answers 1500; the 3 independent builds, made from the contract alone, do not answer alike \(builder 1 answers 1500; builder 2 answers 9; builder 3 answers 1500\), so the contract does not settle this case\./);
  { const au = lock().audits; assert.deepEqual([au[0].claimed, au[0].ran, au[0].notBorneOut, au[0].differences, au[0].clean], [4, 4, 2, 2, false]); assert.deepEqual(lock().extra.auditBuilds, { round: 1, cleared: 1, builds: 3, split: 1, differs: 0 }); }
  { const m = rdv(dir, ['show', 'shippingCost']).out.match(WEAKER); assert.ok(m, 'the receipt says one difference was set aside on the weaker ground'); assert.deepEqual([m![1], m![2]], ['1', '3']); }
  // only checked answers: nothing was cleared by the builds, and the receipt has no such line
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: R1 says 0 at 5000 and the reading says 500.\nINPUT: [5000, "US"]\nEXPECT: 0\n');
  { const c = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(c.code, 0, c.all); assert.match(c.out, /1 claimed difference\(s\) were run and the code answers as the contract says/); assert.doesNotMatch(c.out, /independent builds/); assert.doesNotMatch(rdv(dir, ['show', 'shippingCost']).out, WEAKER); assert.equal(lock().extra.auditBuilds.cleared, 0); }
  // every difference cleared by the builds: the audit is clean, and the receipt carries the weaker ground with it
  writeFileSync(join(a, 'differences.txt'), 'CODE-ONLY: a negative amount answers 500 for US and no rule says so.\nINPUT: [-1, "US"]\n');
  { const c = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(c.code, 0, c.all); assert.doesNotMatch(c.out, /the code answers as the contract says/); assert.match(c.out, /the code answers as the independent builds do on this input \(3 builds/);
    const au = lock().audits.at(-1); assert.deepEqual([au.claimed, au.ran, au.notBorneOut, au.differences, au.clean], [1, 1, 1, 0, true]); assert.match(rdv(dir, ['show', 'shippingCost']).out, WEAKER); }
  // the code answers otherwise than the builds, which answer alike: the difference stands
  writeFileSync(join(dir, 'src/shippingCost.mjs'), readFileSync(join(dir, 'src/shippingCost.mjs'), 'utf8').replace('  return 1500;', '  if (country === "ZZ") return 7;\n  return 1500;')); stage();
  writeFileSync(join(a, 'differences.txt'), 'CODE-ONLY: the country ZZ.\nINPUT: [100, "ZZ"]\n');
  { const d = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(d.code, 1, d.all); assert.match(d.out, /part in 1 place\(s\):\n {4}CODE-ONLY: the country ZZ\. Run on \[100,"ZZ"\], the code answers 7; each of the 3 independent builds, made from the contract alone, answers 1500\./); assert.doesNotMatch(d.out, /not kept as differences/); assert.equal(lock().extra.auditBuilds.differs, 1); assert.doesNotMatch(rdv(dir, ['show', 'shippingCost']).out, WEAKER); }
  // a build takes part only when it was made from the contract as it is audited; with fewer than two, the case is run and nothing more, as before
  for (const i of [1, 2]) writeFileSync(join(u, 'build/room-' + i + '/contract.sir'), readFileSync(join(u, 'build/room-' + i + '/contract.sir'), 'utf8') + 'R9 Something the contract no longer says.\n');
  writeFileSync(join(a, 'differences.txt'), 'CODE-ONLY: a negative amount answers 500 for US and no rule says so.\nINPUT: [-1, "US"]\n');
  { const d = rdv(dir, ['audit', 'shippingCost', '--grade']); assert.equal(d.code, 1, d.all); assert.match(d.out, /part in 1 place\(s\):\n {4}CODE-ONLY: a negative amount answers 500 for US and no rule says so\. Run on \[-1,"US"\], the code answers 500\.\n/); assert.doesNotMatch(d.out, /independent builds/); }
});
test('a word whose job is one language\'s values says so in its contract: it is held on them, and it is not ported', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': SIR_RULES });
  const odd = inputs(dir, 'odd.json', [...MANY.slice(0, 4), ...Array.from({ length: 12 }, (_, i) => [100 + i, i % 2 ? 7 : [i]])]);   // most calls give a country that is not text
  const no = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', odd]); assert.equal(no.code, 1); assert.match(no.all, /only 4 of 16 inputs fit the signature given/); assert.match(no.all, /If this word's whole job is values that only js has, say so in its contract: {2}SCOPE host-only js: <why>/);
  writeFileSync(join(dir, 'rules.sir'), SIR_RULES + 'SCOPE host-only py: wrong language\n'); assert.match(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', odd]).all, /its contract says it is host-only for py, and this is a js function/);
  writeFileSync(join(dir, 'rules.sir'), SIR_RULES + 'SCOPE host-only js: a country may be any JavaScript value, and anything that is not the text US pays the other rate\n');
  const yes = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', odd]); assert.equal(yes.code, 0, yes.all); assert.match(yes.out, /16 answers|16 recorded|16\b/);
  assert.match(readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.sir'), 'utf8'), /^SCOPE host-only js: a country may be any JavaScript value/m);
  const port = rdv(dir, ['port', 'shippingCost', '--lang', 'rust']); assert.equal(port.code, 1); assert.match(port.all, /shippingCost is not ported: its contract says its job is values that only js has \(a country may be any JavaScript value/);
});
test('a word may name a function that is called something else in the code: it is held where the function lives, under the word\'s name', () => {
  const dir = project({ 'src/pricing.mjs': GOOD_A.replace('function shippingCost', 'function cost') + 'export function other(a) {\n  if (a > 3) return a * 2;\n  return a > 1 ? 1 : 0;\n}\n', 'rules.sir': SIR_RULES });
  const l = rdv(dir, ['lock', 'src/pricing.mjs', 'cost', '--as', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(l.code, 0, l.all);
  const lock = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')); assert.deepEqual([lock.export, lock.symbol, lock.reference, lock.source], ['shippingCost', 'cost', null, 'src/pricing.mjs']);
  const show = rdv(dir, ['show', 'shippingCost']); assert.match(show.out, /^DRAFT {2}shippingCost {3}src\/pricing\.mjs/m, 'it is held as written code, not as a word recorded from a reference');
  const g = rdv(dir, ['glue']); assert.doesNotMatch(g.out, /pricing\.mjs:\d+ {2}cost/, 'the function is a word, so what it decides is stated'); assert.match(g.out, /pricing\.mjs:\d+ {2}other/);
  assert.match(rdv(dir, ['lock', 'src/pricing.mjs', 'cost', '--as', 'x', '--name', 'y', '--inputs', inputs(dir, 'in.json', MANY)]).all, /--name records a word from a reference, to be built elsewhere; --as names code that is already written here/);
  writeFileSync(join(dir, 'src/pricing.mjs'), readFileSync(join(dir, 'src/pricing.mjs'), 'utf8').replace('return 500', 'return 501')); const st = bare(dir); assert.match(st.out, /STOP {2}shippingCost/);
});
test('audit reads a case\'s INPUT the way the recorder reads an input: as rdv writes values (selfhost #166)', () => {
  const rows = Array.from({ length: 40 }, (_, i) => [[{ __t: 'set', values: Array.from({ length: i % 5 }, (_, k) => k) }, i, 'a' + i, null, [i]][i % 5]]);
  const dir = project({ 'src/members.mjs': 'export function members(v) {\n  if (v instanceof Set) return v.size;\n  return -1;\n}\n', 'rules.txt': '1. A set answers how many members it has.\n2. Anything else answers -1.\n' });
  const lk = rdv(dir, ['lock', 'src/members.mjs', 'members', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', rows)]); assert.equal(lk.code, 0, lk.all);
  const a = join(dir, '.rederive/units/members/audit'); const st = rdv(dir, ['audit', 'members']); assert.equal(st.code, 0, st.all);
  writeFileSync(join(a, 'reader-1/read.sir'), 'R1 A set answers its size.\nR2 Anything else answers -1.\n'); const df = rdv(dir, ['audit', 'members', '--diff']); assert.equal(df.code, 0, df.all);
  assert.match(readFileSync(join(a, 'DIFF.md'), 'utf8'), /it is read as the contract's recorded inputs are written/);
  // handed over unread this was a map, the code answered -1, and a difference that is none was kept
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: reading 1 seems to say a set of three answers -1, and rule 1 says 3.\nINPUT: [{"__t":"set","values":[1,2,3]}]\nEXPECT: 3\n');
  const g = rdv(dir, ['audit', 'members', '--grade']); assert.match(g.out, /1 claimed difference\(s\) were run and the code answers as the contract says/, g.all); assert.equal(g.code, 0, g.all);
  // a case that cannot be read is not run, and says so; it stays a difference
  rdv(dir, ['audit', 'members']); writeFileSync(join(a, 'reader-1/read.sir'), 'R1 A set answers its size.\nR2 Anything else answers -1.\n'); rdv(dir, ['audit', 'members', '--diff']);
  writeFileSync(join(a, 'differences.txt'), 'DISAGREE: reading 1 says seven answers 7.\nINPUT: [{"__t":"num","v":"7"}]\nEXPECT: -1\n');
  const bad = rdv(dir, ['audit', 'members', '--grade']); assert.equal(bad.code, 1, bad.all); assert.match(bad.out, /could not be read as rdv writes values, so it was not run/);
});
