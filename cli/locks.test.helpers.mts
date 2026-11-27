// What the tests of cli/locks/ share: the fixtures and the helpers every cli/locks-*.test.mts file imports. Each test file runs as its
// own process, so each has its own NO_HOME and its own projects.
// Tests for `rdv lock` and its companions (cli/locks/locks.mjs): record, check, relock, the refusals, the frozen clock,
// the date seam, in-place changes, inputs traced from a locked parent, strength, and the Claude Code hook.
// Each test drives the real CLI in a throwaway project, because the commands load the person's code, register module
// hooks and exit with a status: the behavior under test is the process, not a function.
// Run: npx tsx --test cli/locks.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, readdirSync, utimesSync, statSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';

// THE TESTS RUN THE BUILT rdv. Each test starts rdv many times (about 500 starts in all), and starting it from the source through tsx
// costs half a second each time; the bundle starts in under a tenth. So that nobody tests yesterday's bundle, it is made current once,
// here, when a test file loads: built again when it is missing or older than the newest file under cli/ (to a file of its own, then
// moved into place, since ten test files load at once). Three things are set for every rdv a test starts, here and inside the tests,
// which all start it with process.execArgv and process.env: no tsx loader in the child, and nothing kept between runs (a built rdv
// keeps answers; RDV_KEEP=0 turns that off, and the one test about keeping sets RDV_KEEP itself).
const HERE = dirname(fileURLToPath(import.meta.url));
export const RDV = join(HERE, '..', 'dist', 'cli.cjs');
const newestUnder = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((n, e) => Math.max(n, e.isDirectory() ? newestUnder(join(d, e.name)) : statSync(join(d, e.name)).mtimeMs), 0);
const bundleIsCurrent = () => { try { return statSync(RDV).mtimeMs >= newestUnder(HERE); } catch { return false; } };
if (!bundleIsCurrent()) { const root = join(HERE, '..'); const mine = `dist/cli.cjs.${process.pid}`;
  const build = String(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts.build).replace('--outfile=dist/cli.cjs', `--outfile=${mine}`);
  const b = spawnSync('sh', ['-c', build], { cwd: root, encoding: 'utf8', env: { ...process.env, PATH: `${join(root, 'node_modules', '.bin')}:${process.env.PATH}` } });
  if (b.status !== 0) throw new Error(`the tests run dist/cli.cjs, which is out of date and could not be built:\n${b.stderr}`);
  renameSync(join(root, mine), RDV); console.error('locks tests: dist/cli.cjs was missing or older than cli/, so it was built again'); }
process.execArgv.length = 0;
process.env.RDV_KEEP = '0';
export const project = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'rdv-locks-'));
  for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text); }
  return dir;
};
export const NO_HOME = mkdtempSync(join(tmpdir(), 'rdv-locks-nohome-'));   // never this machine's real ~/.rederive
export const rdv = (dir: string, args: string[], input?: string) => {
  const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', input, timeout: 120_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } });
  return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr };
};
export const inputs = (dir: string, name: string, rows: unknown[][]) => { writeFileSync(join(dir, name), JSON.stringify(rows)); return name; };
export const SHIP = `export function shipping(cents, country) {\n  if (cents >= 5000) return 0;\n  return country === 'US' ? 500 : 1500;\n}\n`;
export const SHIP_ROWS = [[0, 'US'], [4999, 'US'], [5000, 'US'], [5001, 'CA'], [100, 'CA'], [100, ''], [-1, 'US'], [4999, 'us']];
export const lockShipping = (dir: string) => rdv(dir, ['lock', 'ship.mjs', 'shipping', '--sig', 'shipping(cents: i64, country: text) -> i64', '--inputs', inputs(dir, 'in.json', SHIP_ROWS), '--about', 'Shipping cost in cents.']);

// A stand-in for a browser, enough to run the review page's own script: elements that hold children, text, a value and listeners.
export function openPage(html: string) {
  const ids = new Map<string, any>(); const all: any[] = [];
  const make = (tag: string): any => { const e: any = { tag, children: [], listeners: {}, className: '', value: '', hidden: false, checked: false, disabled: false, attrs: {}, _text: '',
    appendChild(c: any) { e.children.push(c); return c; }, addEventListener(t: string, f: any) { (e.listeners[t] ??= []).push(f); }, fire(t: string) { for (const f of e.listeners[t] ?? []) f({ target: e }); },
    click() { e.fire('click'); }, focus() {}, select() {}, setAttribute(k: string, v: string) { e.attrs[k] = v; }, removeAttribute(k: string) { delete e.attrs[k]; },
    set(v: string) { e.value = v; e.fire('input'); },
    get textContent() { return e._text + e.children.map((c: any) => c.textContent).join(''); }, set textContent(v: string) { e._text = v; e.children = []; } }; all.push(e); return e; };
  for (const m of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"[^>]*>/g)) { const e = make(m[1]); if (/\bdisabled\b/.test(m[0])) e.disabled = true; ids.set(m[2], e); }
  ids.get('review-data')._text = html.match(/<script id="review-data" type="application\/json">([\s\S]*?)<\/script>/)![1];
  const document = { getElementById: (id: string) => ids.get(id) ?? null, createElement: make, createTextNode: (t: string) => ({ textContent: t }), execCommand() {},
    querySelector: (sel: string) => { const m = sel.match(/^input\[name="(\w+)"\]\[value="(\w+)"\]$/); return m ? all.find((e) => e.tag === 'input' && e.name === m[1] && e.value === m[2]) ?? null : null; } };
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
  new Function('document', 'navigator', script)(document, { clipboard: { writeText: async () => {} } });
  const radios = () => all.filter((e) => e.tag === 'input' && e.type === 'radio');
  return { byId: (id: string) => ids.get(id), text: () => ids.get('host').textContent, checked: () => radios().filter((r) => r.checked),
    pick(i: number, v: string) { for (const r of radios()) if (r.name === `w${i}`) r.checked = r.value === v; radios().find((r) => r.name === `w${i}` && r.value === v).fire('change'); },
    why: (i: number) => all.filter((e) => e.tag === 'input' && e.className === 'why')[i] };
}

// ---- the consolidated surface: two verbs, no signature to write, strength measured without asking, bare `rdv`
export const bare = (dir: string, args: string[] = []) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); return { code: r.status, out: r.stdout, err: r.stderr }; };

// ---- build: a new function from written rules, graded on answers its builders never saw
export const REF = `export function ref(cents, country) {\n  if (cents >= 5000) return 0;\n  return country === 'US' ? 500 : 1500;\n}\n`;
export const MANY = Array.from({ length: 40 }, (_, i) => [[0, 1, 77, 4999, 5000, 5001, 9999, -1][i % 8], ['US', 'CA', '', 'us', 'DE'][i % 5]]);
export const GOOD_A = `export function shippingCost(cents, country) {\n  if (cents >= 5000) return 0;\n  if (country === "US") return 500;\n  return 1500;\n}\n`;
export const GOOD_B = `export function shippingCost(cents, country) { return cents >= 5000 ? 0 : (country === "US" ? 500 : 1500); }\n`;
export const WRONG = `export function shippingCost(cents, country) { return cents > 5000 ? 0 : (String(country).toUpperCase() === "US" ? 500 : 1500); }\n`;
export const staged = () => {
  const dir = project({ 'ref.mjs': REF, 'rules.txt': '1. An order of 5000 cents or more ships free: the answer is 0.\n2. Otherwise the answer is 500 when the country is exactly "US",\n   and 1500 for every other country.\n' });
  assert.equal(rdv(dir, ['lock', 'ref.mjs', 'ref', '--name', 'shippingCost', '--inputs', inputs(dir, 'in.json', MANY), '--reference', 'the old checkout']).code, 0);
  const s = rdv(dir, ['build', 'shippingCost', '--rules', 'rules.txt', '--into', 'src/shippingCost.mjs', '--loose']); assert.equal(s.code, 0, s.all);
  const emit = (i: number, text: string) => writeFileSync(join(dir, `.rederive/units/shipping_cost/build/room-${i}/emit.mjs`), text);
  return { dir, s, emit };
};

// a word whose answers were recorded from a function written for the purpose: nothing outside the model vouches for it
export const pendingWord = (n = 2) => {
  const dir = project({ 'gen.mjs': REF.replace('export function ref', 'export function gen'), 'rules.txt': '1. An order of 5000 cents or more ships free: the answer is 0.\n2. Otherwise the answer is 500 when the country is exactly "US",\n   and 1500 for every other country.\n' });
  assert.equal(rdv(dir, ['lock', 'gen.mjs', 'gen', '--name', 'shippingCost', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);   // no --reference: a weak source
  assert.equal(rdv(dir, ['build', 'shippingCost', '--rules', 'rules.txt', '--into', 'src/shippingCost.mjs', '--n', String(n), '--loose']).code, 0);
  const emit = (i: number, text: string) => writeFileSync(join(dir, `.rederive/units/shipping_cost/build/room-${i}/emit.mjs`), text);
  return { dir, emit };
};
export const splitPass = () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_A.replace('if (cents >= 5000) return 0;', 'if (country === null) return 9;\n  if (cents >= 5000) return 0;')); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0); const room = join(dir, '.rederive/units/shipping_cost/challenge/room-1');
  writeFileSync(join(room, 'attack.json'), JSON.stringify([...Array.from({ length: 30 }, (_, i) => [4990 + i, 'US']), [5, null]])); writeFileSync(join(room, 'questions.txt'), '');
  const g = rdv(dir, ['challenge', 'shippingCost', '--grade']); assert.match(g.out, /1 input\(s\) where builds that followed the same rules give different answers/);
  const splits = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/challenge/splits.json'), 'utf8')); assert.equal(splits.length, 1); assert.deepEqual(splits[0].args, [5, null]);
  assert.match(rdv(dir, ['questions', 'shippingCost']).out, /1\. \(adversary, pass 1\) Builds that followed the same rules give different answers for shippingCost\(5, null\): builder 1 gave 1500; builder 2 gave 9\./);
  const settle = (by: string, answer: string) => { writeFileSync(join(dir, 'a.json'), JSON.stringify([{ q: 1, by, answer }])); const r = rdv(dir, ['settle', 'shippingCost', '--answers', 'a.json']); assert.equal(r.code, 0, r.all); };
  return { dir, settle };
};
export const auditClean = (dir: string, name = 'shippingCost', unit = 'shipping_cost') => { const a = join(dir, `.rederive/units/${unit}/audit`); assert.equal(rdv(dir, ['audit', name, '--n', '1']).code, 0);
  writeFileSync(join(a, 'reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n'); assert.equal(rdv(dir, ['audit', name, '--diff']).code, 0); writeFileSync(join(a, 'differences.txt'), 'NONE\n'); const g = rdv(dir, ['audit', name, '--grade']); assert.equal(g.code, 0, g.all); };

export const RULES = '1. An order of 5000 cents or more ships free: the answer is 0.\n2. Otherwise the answer is 500 when the country is exactly "US",\n   and 1500 for every other country.\n';

export const SIR_RULES = `FIDELITY spec
ANCHOR docs/rates.md §2 "Shipping" — the 2025 rate card
SIG shipping_cost(cents: f64, country: text) -> i64
ENVELOPE cents is any number and country any text; anything else is outside these rules.
DESCRIPTION What an order pays for shipping, in cents.
R1 An order at or above FREE_FROM cents ships free: the answer is 0.
R2 Below FREE_FROM, the answer is the RATE for the country,
   and the RATE for OTHER when the country is not in the table.
PINNED number FREE_FROM = 5000 CITED R1 — the 2025 rate card
TABLE RATE by country (matched exactly, case and all)
  US -> 500
  OTHER -> 1500
INVARIANT the answer is 0, 500 or 1500 and never anything else.
SCOPE IN: R1-R2. OUT: tax, currency, and countries the table does not name one by one.
`;
export const HAS_GO = spawnSync(process.env.RDV_GO || 'go', ['version'], { encoding: 'utf8' }).status === 0;
export const HAS_DART = spawnSync(process.env.RDV_DART || 'dart', ['--version'], { encoding: 'utf8' }).status === 0;
export const HAS = (cmd: string) => spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).status === 0;
export const PORT_RULES = SIR_RULES.replace('SIG shipping_cost(cents: f64, country: text) -> i64', 'SIG shipping_cost(cents: f64, type: text) -> i64 | none');
export const portDir = (dir: string, lang: string) => join(dir, '.rederive/units/shipping_cost/port', lang);
export const emitTo = (dir: string, lang: string, i: number, files: Record<string, string>) => { for (const [name, text] of Object.entries(files)) { const f = join(portDir(dir, lang), `emit_${i}`, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); } };
export const RS = (body: string) => ({ 'shipping_cost.rs': `pub fn shipping_cost(cents: f64, type_: &str) -> Option<i64> {\n${body}\n}\n` });
export const DRIVERS = join(dirname(fileURLToPath(import.meta.url)), '..', 'drivers');
export const PY = (body: string) => ({ 'shipping_cost.py': `from __future__ import annotations\n\n\ndef shipping_cost(cents: float, type_: str) -> int | None:\n${body}\n` });
export const TOY = `import { pathToFileURL } from 'node:url'; import { existsSync } from 'node:fs'; import { join } from 'node:path';
export default ({ snake }) => ({ api: 1, id: 'toy', name: 'Toy', version: '0', files: ['*.toy'], watch: ['.toy'],
  toolchain: () => ({ ok: true, found: 'toy 1' }),
  native: ({ unit, sig }) => ({ sig: 'toy ' + unit + '/' + sig.args.length, abi: 'one file, ' + unit + '.toy.mjs, exporting ' + snake(unit) }),
  room: ({ unit, emit }) => 'WRITE ' + emit + '/' + unit + '.toy.mjs',
  artifact: (emit) => { const f = join(emit, 'shipping_cost.toy.mjs'); return existsSync(f) ? f : null; },
  prepare: async (artifact, { unit }) => { const fn = (await import(pathToFileURL(artifact).href))[unit]; return { typeCheck: { applicable: false, ok: null, report: '' }, callBatch: async (calls) => calls.map((a) => { try { return fn(...a); } catch (e) { return { __threw: String(e.message) }; } }) }; },
  defines: () => [], use: ({ artifact }) => 'Use ' + artifact + '.' });
`;
