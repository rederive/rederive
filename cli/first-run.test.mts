// What a new user's first commands do, run the way they run them: from the project folder, with no --root. The other lock
// tests always pass --root, which is how the first two findings here went unseen until a packed build was run in a container.
// Run: npx tsx --test cli/first-run.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { project, RDV, NO_HOME } from './locks.test.helpers.mts';

const run = (cwd: string, args: string[]) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); return { code: r.status, all: r.stdout + r.stderr }; };
const FIVE = '[[1],[2],[3],[0],[10]]';

test('a first lock in a project that is not a git repository is kept at the project, not beside the file', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/rate.js': 'export const RATE = 3;\n', 'src/price.js': "import { RATE } from './rate.js';\nexport function price(qty) { return qty * RATE; }\n", 'in.json': FIVE });
  const lk = run(dir, ['lock', 'src/price.js', 'price', '--inputs', 'in.json']); assert.equal(lk.code, 0, lk.all);
  assert.ok(existsSync(join(dir, '.rederive/units/price/lock.json')), 'the lock is at the project'); assert.ok(!existsSync(join(dir, 'src/.rederive')), 'and not in src/');
  const st = run(dir, []); assert.equal(st.code, 0, st.all); assert.match(st.all, /1 held function\(s\): all still do what they did/);
  // a change in a file the function imports is a change in what it does
  writeFileSync(join(dir, 'src/rate.js'), 'export const RATE = 4;\n');
  const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}price/); assert.match(stop.all, /was {2}3\n\s+now {2}4/);
});

test('TypeScript is locked on every supported Node: a module, CommonJS by default, .mts, and an extensionless import', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'src/rate.ts': 'export const RATE: number = 3;\n',
    'src/price.ts': "import { RATE } from './rate';\ninterface Line { qty: number }\nexport function price(qty: number): number { const l: Line = { qty }; return l.qty * RATE; }\n",
    'src/half.mts': 'export function half(n: number): number { return n / 2; }\n', 'in.json': FIVE });
  for (const [file, name] of [['src/price.ts', 'price'], ['src/half.mts', 'half']]) { const r = run(dir, ['lock', file, name, '--inputs', 'in.json']); assert.equal(r.code, 0, r.all); assert.match(r.all, /^LOCKED/); }
  assert.equal(run(dir, []).code, 0);
});

// ---- what real projects have in them (selfhost #169 to #174): each of these was a refusal, a hang or silence in a container run
const lockOk = (dir: string, file: string, name: string) => { const r = run(dir, ['lock', file, name, '--inputs', 'in.json']); assert.equal(r.code, 0, r.all); assert.match(r.all, /^LOCKED/); assert.doesNotMatch(r.all, /Warning/); return r; };

test('TypeScript as projects write it: a type imported without the word type, an enum, a parameter property, "./x.js" that is x.ts', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "commonjs" }\n', 'in.json': FIVE,
    'src/types.ts': 'export interface Shape { n: number }\nexport type Id = string;\nexport const BASE = 2;\n',
    'src/a.ts': "import { Shape, BASE, Id } from './types.js';\n// Shape is the input\nenum Tier { Free = 1, Paid = 3 }\nclass P { constructor(public n: number) {} }\nexport function get(n: number): number { const s: Shape = { n }; const id: Id = 'x'; return new P(s.n).n * BASE * (n > 5 ? Tier.Paid : Tier.Free) + id.length; }\n" });
  lockOk(dir, 'src/a.ts', 'get'); assert.equal(run(dir, []).code, 0);
  // the value that was imported beside the types is still followed
  writeFileSync(join(dir, 'src/types.ts'), 'export interface Shape { n: number }\nexport type Id = string;\nexport const BASE = 5;\n');
  const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}get/);
});

test('a .js file written as a module in a package marked commonjs is loaded as its bundler loads it', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "commonjs" }\n', 'in.json': FIVE, 'src/k.js': 'export const K = 7;\n', 'src/a.js': "import { K } from './k';\nexport function seven(n) { return n * K; }\n",
    'src/old.js': 'exports.twice = function (n) { return n * 2; };\n' });
  lockOk(dir, 'src/a.js', 'seven'); lockOk(dir, 'src/old.js', 'twice');
  // and where the package says nothing, with no warning from Node over the receipt
  const bare = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE, 'src/a.js': 'export function seven(n) { return n * 7; }\n', 'src/old.js': 'exports.twice = function (n) { return n * 2; };\n' });
  lockOk(bare, 'src/a.js', 'seven'); lockOk(bare, 'src/old.js', 'twice'); const st = run(bare, []); assert.equal(st.code, 0, st.all); assert.doesNotMatch(st.all, /Warning/);
});

test('a default export is locked by its own name, and so is module.exports = function', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE, 'src/a.mjs': 'export default function twice(n) { return n * 2; }\n', 'src/b.js': 'module.exports = function thrice(n) { return n * 3; };\n' });
  lockOk(dir, 'src/a.mjs', 'twice'); lockOk(dir, 'src/b.js', 'thrice'); assert.equal(run(dir, []).code, 0);
});

test('a first lock that cannot find the function says what the file does export, in words for a first lock', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE, 'src/a.mjs': 'export class Cart { static fee(n) { return n; } }\nexport function twice(n) { return n * 2; }\n', 'bad.json': '[[1],[2' });
  const r = run(dir, ['lock', 'src/a.mjs', 'nope', '--inputs', 'in.json']); assert.equal(r.code, 1); assert.match(r.all, /does not export a function named nope\. It exports: Cart, twice/); assert.doesNotMatch(r.all, /no longer/);
  const b = run(dir, ['lock', 'src/a.mjs', 'twice', '--inputs', 'bad.json']); assert.equal(b.code, 2); assert.match(b.all, /bad\.json is not JSON that can be read/); assert.doesNotMatch(b.all, /at JSON\.parse/);
});

test('a file that keeps the program running does not keep rdv running, and one that listens is the same', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE, 'src/a.mjs': "import http from 'node:http';\nhttp.createServer(() => {}).listen(0); setInterval(() => {}, 1000);\nexport function twice(n) { return n * 2; }\n" });
  const r = spawnSync(process.execPath, [...process.execArgv, RDV, 'lock', 'src/a.mjs', 'twice', '--inputs', 'in.json'], { cwd: dir, encoding: 'utf8', timeout: 30_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } });
  assert.equal(r.status, 0, `ended by itself (signal ${r.signal}): ${r.stdout}${r.stderr}`); assert.match(r.stdout, /^LOCKED/);
  const s = spawnSync(process.execPath, [...process.execArgv, RDV, 'show', 'twice'], { cwd: dir, encoding: 'utf8', timeout: 30_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); assert.equal(s.status, 0, `show ended by itself (signal ${s.signal})`);
});

test('a function that prints or ends the program is recorded without its noise and without ending rdv', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE,
    'src/a.mjs': "export function loud(n) { for (let i = 0; i < 50; i++) console.log('x'.repeat(80)); console.error('warn'); return n; }\nexport function quit(n) { if (n === 10) process.exit(0); return n; }\n" });
  const l = lockOk(dir, 'src/a.mjs', 'loud'); assert.doesNotMatch(l.all, /x{20}|^warn$/m);
  const q = lockOk(dir, 'src/a.mjs', 'quit'); assert.match(q.all, /recorded answers/);
  const st = run(dir, []); assert.equal(st.code, 0, st.all); assert.match(st.all, /2 held function\(s\): all still do what they did/); assert.doesNotMatch(st.all, /x{20}/);
});

test('a file with JSX is not read: the refusal says where the function belongs and how the component gets it back', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'in.json': FIVE, 'src/a.tsx': "export function label(n: number): string { return n > 5 ? 'many' : 'few'; }\nexport const View = () => <div>{label(3)}</div>;\n" });
  // even with a compiler in the project: rdv borrows none
  mkdirSync(join(dir, 'node_modules/typescript'), { recursive: true }); writeFileSync(join(dir, 'node_modules/typescript/package.json'), '{ "name": "typescript", "main": "i.js" }\n'); writeFileSync(join(dir, 'node_modules/typescript/i.js'), "exports.transpileModule = (src) => ({ outputText: 'export function label() { return 1; }' });\n");
  const r = run(dir, ['lock', 'src/a.tsx', 'label', '--inputs', 'in.json']); assert.equal(r.code, 1); assert.match(r.all, /src\/a\.tsx does not load: it has JSX in it, and rederive does not read layout\. Move what the function decides into a plain \.ts or \.js file/); assert.match(r.all, /rdv adapt <name> --to react writes the hook/);
});

// ---- async, error codes, and methods (selfhost #175 to #177)
const ASYNC_SRC = `export async function quote(n, country) {
  await new Promise((r) => setTimeout(r, 1));
  if (n < 0) { const e = new Error('negative amount'); e.code = 'E_NEGATIVE'; throw e; }
  if (country === 'XX') throw new Error('no such country');
  return { total: n * (country === 'US' ? 1 : 1.2), year: new Date().getFullYear() };
}
export class Cart {
  static fee(n) { return n > 50 ? 0 : 5; }
  add(price, qty) { if (qty <= 0) { const e = new RangeError('bad qty'); e.code = 'E_QTY'; throw e; } this.items.push({ price, qty }); this.total += price * qty; return this.items.length; }
  async checkout(code) { await null; if (code === 'HALF') this.total = this.total / 2; return this.total; }
}
`;
const asyncProject = () => project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/a.js': ASYNC_SRC,
  'quote.json': '[[10,"US"],[10,"DE"],[-1,"US"],[5,"XX"],[0,"US"],[99,"FR"],[-5,"DE"]]', 'fee.json': '[[10],[50],[51],[0],[100]]',
  'add.json': '[[{"items":[],"total":0},5,2],[{"items":[{"price":1,"qty":1}],"total":1},3,3],[{"items":[],"total":0},5,0],[{"items":[],"total":0},1,1],[{"items":[],"total":10},2,-1],[{"items":[],"total":0},7,7]]',
  'co.json': '[[{"items":[],"total":10},"HALF"],[{"items":[],"total":10},"NONE"],[{"items":[],"total":0},"HALF"],[{"items":[],"total":7},"HALF"],[{"items":[],"total":7},""]]' });
const edit = (dir: string, from: string, to: string) => { const p = join(dir, 'src/a.js'); const s = readFileSync(p, 'utf8'); assert.ok(s.includes(from), from); writeFileSync(p, s.replace(from, to)); };

test('an async function is locked: what its promise settles to is the answer, a rejection is an error, the clock stays frozen across the wait', () => {
  const dir = asyncProject();
  const lk = run(dir, ['lock', 'src/a.js', 'quote', '--inputs', 'quote.json']); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /^LOCKED {2}quote/); assert.match(lk.all, /Async: {3}its answers are what its promise settles to/); assert.match(lk.all, /"year":2026/);
  assert.equal(run(dir, []).code, 0);
  edit(dir, '1.2', '1.25'); const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}quote/); assert.match(stop.all, /was {2}\{"total":12,"year":2026\}\n\s+now {2}\{"total":12\.5,"year":2026\}/);
  // it is built from written rules like any other: the builders are told it is async, and the contract's language file says so
  edit(dir, '1.25', '1.2'); writeFileSync(join(dir, 'rules.txt'), 'R1 If n is below zero it fails with an error whose code is E_NEGATIVE.\nR2 If country is XX it fails.\nR3 Otherwise total is n for US and n times 1.2 for any other country, and year is the current year.\n');
  const b = run(dir, ['build', 'quote', '--rules', 'rules.txt', '--loose']); assert.doesNotMatch(b.all, /is async\. An async function is locked and held/);
  if (existsSync(join(dir, '.rederive/units/quote/build/prompt-1.txt'))) assert.match(readFileSync(join(dir, '.rederive/units/quote/build/prompt-1.txt'), 'utf8'), /export async function quote\(n, country\)\n[\s\S]*The function is async: it returns a promise/);
  assert.match(readFileSync(join(dir, '.rederive/units/quote/sir/quote.js.sir'), 'utf8'), /^SIG export async function quote\(/m);
});

test("an error is held by its code and not by its wording", () => {
  const dir = asyncProject(); const lk = run(dir, ['lock', 'src/a.js', 'quote', '--inputs', 'quote.json']); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /2 of its recorded errors carry a code, and the code is held/);
  edit(dir, "'negative amount'", "'the amount is below zero'"); assert.equal(run(dir, []).code, 0, 'new wording is not a change');
  edit(dir, 'E_NEGATIVE', 'E_NEG'); const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /was {2}an error with code "E_NEGATIVE"\n\s+now {2}an error with code "E_NEG"/);
  // recorded with the person's words, the changed errors are footnoted as their decision
  const rl = run(dir, ['relock', 'quote', '--accept', '--reason', 'The code for a negative amount is now E_NEG.']); assert.equal(rl.code, 0, rl.all); assert.match(rl.all, /2 {2}a person's decision: The code for a negative amount is now E_NEG\./);
  assert.equal(run(dir, []).code, 0);
  // an error that had no code and gains one is a change too, and so is one that loses its code
  edit(dir, "throw new Error('no such country')", "throw Object.assign(new Error('no such country'), { status: 404 })"); const gained = run(dir, []); assert.equal(gained.code, 1); assert.match(gained.all, /was {2}an error with no code\n\s+now {2}an error with code 404/);
});

test('a method of a class is locked as a function of the object\'s fields: static as it is, an instance method with what it leaves in the object', () => {
  const dir = asyncProject();
  const fee = run(dir, ['lock', 'src/a.js', 'Cart.fee', '--inputs', 'fee.json']); assert.equal(fee.code, 0, fee.all); assert.match(fee.all, /^LOCKED {2}cartFee/);
  const add = run(dir, ['lock', 'src/a.js', 'Cart.add', '--inputs', 'add.json']); assert.equal(add.code, 0, add.all); assert.match(add.all, /Takes: {3}cart \(any JSON value\), price/); assert.match(add.all, /Changes cart in place/); assert.match(add.all, /Strength: catches \d+ of \d+/);
  const co = run(dir, ['lock', 'src/a.js', 'Cart.checkout', '--inputs', 'co.json']); assert.equal(co.code, 0, co.all); assert.match(co.all, /Async:/); assert.match(co.all, /Changes cart in place/);
  assert.equal(run(dir, []).code, 0);
  edit(dir, 'this.total += price * qty', 'this.total += price'); edit(dir, 'n > 50', 'n >= 50'); edit(dir, 'this.total / 2', 'this.total / 4');
  const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); for (const w of ['cartAdd', 'cartFee', 'cartCheckout']) assert.match(stop.all, new RegExp(`STOP {2}${w} in src/a\\.js`));
  const none = run(dir, ['lock', 'src/a.js', 'Cart.nope', '--inputs', 'fee.json']); assert.equal(none.code, 1); assert.match(none.all, /A method is named Class\.method, and its class has to be exported/);
});

test('rdv adapt writes the glue around a locked function: a remembered value, state with one action, or data/error/loading; never over a file that is there', () => {
  const dir = asyncProject(); writeFileSync(join(dir, 'src/p.ts'), 'export function price(qty: number, each: number): number { return qty * each; }\n'); writeFileSync(join(dir, 'p.json'), '[[1,2],[2,3],[0,5],[4,4],[9,1]]');
  for (const [name, inputs, file] of [['quote', 'quote.json', 'src/a.js'], ['Cart.add', 'add.json', 'src/a.js'], ['Cart.fee', 'fee.json', 'src/a.js'], ['price', 'p.json', 'src/p.ts']]) assert.equal(run(dir, ['lock', file, name, '--inputs', inputs]).code, 0);
  const memo = run(dir, ['adapt', 'price', '--to', 'react']); assert.equal(memo.code, 0, memo.all); assert.match(memo.all, /Wrote src\/usePrice\.ts: usePrice, a value worked out again only when an input changes\.\nIt is glue: it decides nothing and is not locked\. price is/);
  const hook = readFileSync(join(dir, 'src/usePrice.ts'), 'utf8'); assert.match(hook, /import \{ price \} from '\.\/p';/); assert.match(hook, /export function usePrice\(qty: Parameters<typeof price>\[0\], each: Parameters<typeof price>\[1\]\) \{ return useMemo\(\(\) => price\(qty, each\), \[qty, each\]\); \}/);
  assert.equal(run(dir, ['adapt', 'cartAdd']).code, 0); const st = readFileSync(join(dir, 'src/useCartAdd.js'), 'utf8'); assert.match(st, /const \[cart, set\] = useState\(initial\);/); assert.match(st, /Object\.assign\(Object\.create\(Cart\.prototype\), structuredClone\(cart\)\); const result = held\.add\(price, qty\);/);
  assert.equal(run(dir, ['adapt', 'cartFee']).code, 0); assert.match(readFileSync(join(dir, 'src/useCartFee.js'), 'utf8'), /useMemo\(\(\) => Cart\.fee\(n\), \[n\]\)/);
  assert.equal(run(dir, ['adapt', 'quote']).code, 0); assert.match(readFileSync(join(dir, 'src/useQuote.js'), 'utf8'), /quote\(n, country\)\.then\(/);
  const again = run(dir, ['adapt', 'price']); assert.equal(again.code, 1); assert.match(again.all, /src\/usePrice\.ts is already there\. It is yours to keep or change; --force writes over it\./);
  assert.equal(run(dir, []).code, 0, 'the hooks are not held, and nothing that is held moved');
});

// ---- the commands the live site shows (rederive.ai, llms.txt, prompt.md) still do what the site says, run as `rdv <command>` (selfhost #184)
test('rdv audit with nothing after it, or a folder, is still the dependency audit the homepage shows; with a word\'s name it audits the word', () => {
  const dir = project({ 'package.json': '{ "name": "c", "version": "1.0.0", "dependencies": { "left-pad": "1.3.0" } }\n', 'in.json': FIVE, 'src/a.mjs': 'export function twice(n) { return n * 2; }\n',
    'package-lock.json': JSON.stringify({ name: 'c', version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name: 'c', version: '1.0.0', dependencies: { 'left-pad': '1.3.0' } }, 'node_modules/left-pad': { version: '1.3.0', resolved: 'https://registry.npmjs.org/left-pad/-/left-pad-1.3.0.tgz', integrity: 'sha512-XI5MPzVNApjAyhQzphX8BkmKsKUxD4LdyK24iZeQGinBN9yTQT3bzwDjaRo4gFFYWYQ6nNiL1Uw4oVoOT+p8zw==' } } }) });
  const bare = run(dir, ['audit']); assert.equal(bare.code, 0, bare.all); assert.match(bare.all, /you chose\s+.*1.* dependency/); assert.match(bare.all, /npm delivered/); assert.doesNotMatch(bare.all, /usage: rdv audit <name>/);
  const json = run(dir, ['audit', '.', '--json']); assert.equal(JSON.parse(json.all.slice(json.all.indexOf('{'))).declared.deps, 1);
  assert.equal(run(dir, ['lock', 'src/a.mjs', 'twice', '--inputs', 'in.json']).code, 0); const word = run(dir, ['audit', 'twice']); assert.match(word.all, /twice has no written rules, so there is nothing to compare a reading of its code with/);
  const guard = run(dir, ['guard', 'package-lock.json', 'package-lock.json']); assert.equal(guard.code, 0, guard.all); assert.match(guard.all, /dep-guard: GREEN/);
  const review = run(dir, ['review']); assert.match(review.all, /--base <ref> is required/); assert.match(run(dir, ['--version']).all, /^rdv \d+\.\d+\.\d+/);
});
