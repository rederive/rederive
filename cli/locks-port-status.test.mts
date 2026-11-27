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
import { RDV, project, rdv, inputs, SHIP, lockShipping, bare, MANY, GOOD_A, GOOD_B, staged, pendingWord, RULES, HAS, PORT_RULES, portDir, emitTo, RS, DRIVERS, PY, TOY } from './locks.test.helpers.mts';
test('a word formed where an inserted piece meets the input is not unstated wording', () => {
  const dir = project({ 'src/esc.mjs': 'export function esc(text) {\n  return text.split("\\n").join("%0A");\n}\n', 'rules.sir': 'SIG esc(text: text) -> text\nENVELOPE any text.\nDESCRIPTION A line feed written as its escape.\nR1 Every line feed is replaced by the three characters "%0A"; every other character is copied.\n' });
  const l = rdv(dir, ['lock', 'src/esc.mjs', 'esc', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', [['line one\nline two'], ['alpha beta\ngamma delta epsilon'], ['plain words here'], [''], ['a\nb'], ['two\n\nbreaks in here'], ['ends with one\n'], ['\nstarts with one'], ['no break at all in this one'], ['x']])]); assert.equal(l.code, 0, l.all);
  assert.doesNotMatch(rdv(dir, ['show', 'esc']).out, /wording no rule states/);
});
test('port: a typed word gets a language file from the driver and a clean room staged by rdv itself; what cannot be ported is refused with the reason', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'loose.txt': RULES, 'rules.sir': PORT_RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const none = rdv(dir, ['port', 'shippingCost', '--lang', 'rust']); assert.equal(none.code, 1); assert.match(none.all, /has no written rules, so there is nothing for a builder in another language to build from/);
  assert.equal(rdv(dir, ['lock', 'shippingCost', '--rules', 'loose.txt']).code, 0);
  const untyped = rdv(dir, ['port', 'shippingCost', '--lang', 'rust']); assert.equal(untyped.code, 1); assert.match(untyped.all, /cannot be ported yet: its signature is untyped .*A builder in another language needs real types/);
  const cobol = rdv(dir, ['port', 'shippingCost', '--lang', 'cobol']); assert.equal(cobol.code, 2); assert.match(cobol.all, /no driver for "cobol" is installed on this machine/); assert.match(cobol.all, /rdv driver add/); assert.match(cobol.all, /not a reason to translate the word by hand/);
  assert.match(rdv(dir, ['port', 'shippingCost', '--lang', 'ts']).all, /held in JavaScript or TypeScript directly/);
  if (!HAS('cargo')) return;
  assert.equal(rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']).code, 0);
  const staged = rdv(dir, ['port', 'shippingCost', '--lang', 'rust']); assert.equal(staged.code, 0, staged.all);
  assert.match(staged.out, /SIG pub fn shipping_cost\(cents: f64, type_: &str\) -> Option<i64>/, 'the judge\'s type mapping, and a Rust keyword is not used as a name');
  const rs = readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.rust.sir'), 'utf8'); assert.match(rs, /^UNIT shipping_cost\nLANG rust\nPRIMARY-SHA256 [0-9a-f]{64}\nSIG pub fn shipping_cost/);
  const card = readFileSync(join(portDir(dir, 'rust'), 'task.md'), 'utf8'); assert.match(card, /Build one function in Rust from its contract/); assert.match(card, /WRITE one Rust source file at:\n.*emit_<i>\/shipping_cost\.rs/); assert.match(card, /write no Cargo\.toml/); assert.doesNotMatch(card, /shippingCost\.mjs/);
  const room = join(portDir(dir, 'rust'), 'cleanroom'); assert.doesNotMatch(readFileSync(join(room, 'shipping_cost.sir'), 'utf8'), /^ORACLE /m, 'builders are not shown the tool-owned lines'); assert.match(readFileSync(join(room, 'examples.txt'), 'utf8'), /=>/);
  assert.equal(rdv(dir, ['status']).code, 0, 'the unit still validates with two language files');
  // the Rust file follows the primary when the contract changes, and builders staged for the old contract are not graded against the new
  writeFileSync(join(dir, 'rules.sir'), readFileSync(join(dir, 'rules.sir'), 'utf8').replace('SCOPE IN: R1-R2.', 'SCOPE IN: R1-R2 only.')); assert.equal(rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']).code, 0);
  assert.notEqual(readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.rust.sir'), 'utf8'), rs, 'rebound to the new primary'); assert.equal(rdv(dir, ['status']).code, 0);
  const stale = rdv(dir, ['port', 'shippingCost', '--lang', 'rust', '--grade']); assert.equal(stale.code, 1); assert.match(stale.all, /contract has changed since its Rust builders were staged/);
});
test('port: Rust builds are graded by rdv\'s own judge through the driver, with no other tool; two that match are verified, a wrong one is not', (t) => {
  if (!HAS('cargo')) { t.skip('cargo is not on the PATH'); return; }
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': PORT_RULES });
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(rdv(dir, ['port', 'shippingCost', '--lang', 'rust', '--grade']).code, 1, 'nothing staged yet');
  assert.equal(rdv(dir, ['port', 'shippingCost', '--lang', 'rust']).code, 0);
  emitTo(dir, 'rust', 1, RS('    if cents >= 5000.0 { Some(0) } else if type_ == "US" { Some(500) } else { Some(1500) }'));
  emitTo(dir, 'rust', 2, RS('    Some(if cents >= 5000.0 { 0 } else if type_ == "US" { 500 } else { 1000 })'));   // wrong for every other country
  const bad = rdv(dir, ['port', 'shippingCost', '--lang', 'rust', '--grade']); assert.equal(bad.code, 1, bad.all); assert.match(bad.out, /builder 2: .*MISSES/); assert.match(bad.out, /NOT VERIFIED this round\. 1 of 2 builds matched every answer/); assert.match(bad.out, /recorded {2}1500\n\s+it gave {3}1000/);
  assert.equal(JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')).ports.rust.verified, false);
  emitTo(dir, 'rust', 2, RS('    if cents >= 5000.0 { return Some(0); }\n    Some(if type_ == "US" { 500 } else { 1500 })'));
  const good = rdv(dir, ['port', 'shippingCost', '--lang', 'rust', '--grade']); assert.equal(good.code, 0, good.all); assert.match(good.out, /shippingCost in Rust: 2 of 2 independent builds, made from the contract alone, match all \d+ held-back answers/); assert.match(good.out, /The graded file is .*emit_1\/shipping_cost\.rs\. To use it, build the project's words crate.*rdv assemble --lang rust --out/);
  const port = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')).ports.rust; assert.equal(port.verified, true); assert.equal(port.rounds, 2); assert.deepEqual(port.driver, { id: 'rust', version: 'built-in', sha256: null, builtIn: true }, 'an exact record: a built-in driver has no fingerprint, and says so'); assert.equal(port.artifacts.length, 2);
  // one crate for the project: the graded file unchanged as a module, a generated lib.rs carrying the rules as docs, and a check that it still is what was graded
  emitTo(dir, 'rust', 3, { 'Cargo.toml': '[package]\nname = "x"\n' });   // a word may not bring a manifest (and so not a dependency): a third folder outside the plan is never read
  const asm = rdv(dir, ['assemble', '--lang', 'rust', '--out', 'rust/words']); assert.equal(asm.code, 0, asm.all); assert.match(asm.out, /one Rust package holding 1 graded word\(s\), each the file that was graded, unchanged/); assert.match(asm.out, /cargo check passes on the assembled crate/); assert.match(asm.out, /use words::\{shipping_cost\}/);
  assert.equal(readFileSync(join(dir, 'rust/words/src/shipping_cost.rs'), 'utf8'), readFileSync(join(portDir(dir, 'rust'), 'emit_1/shipping_cost.rs'), 'utf8'));
  const librs = readFileSync(join(dir, 'rust/words/src/lib.rs'), 'utf8'); assert.match(librs, /#!\[forbid\(unsafe_code\)\]/); assert.match(librs, /mod shipping_cost;\n\/\/\/ shippingCost: 2 of 2 independent builds match all \d+ held-back answers[^\n]*\n(\/\/\/[^\n]*\n)+pub use shipping_cost::shipping_cost;/);
  assert.equal(rdv(dir, ['assemble', '--lang', 'rust', '--out', 'rust/words', '--check']).code, 0);
  assert.equal(rdv(dir, ['assemble', '--lang', 'rust', '--out', 'rust/words']).code, 0, 'assembling again replaces what it wrote');
  writeFileSync(join(dir, 'rust/words/src/shipping_cost.rs'), 'pub fn shipping_cost(_c: f64, _t: &str) -> Option<i64> { Some(0) }\n');
  const edited = rdv(dir, ['assemble', '--lang', 'rust', '--out', 'rust/words', '--check']); assert.equal(edited.code, 1); assert.match(edited.out, /src\/shipping_cost\.rs {3}the word shippingCost: what is here is no longer what was graded/);
  assert.match(rdv(dir, ['assemble', '--lang', 'rust', '--out', 'src']).all, /already holds files rdv did not put there/);
});
test('port: a named record is a Rust struct with named fields, declared once in a shared crate; it has no width limit, and a struct of f64, text and none crosses exactly', (t) => {
  if (!HAS('cargo')) { t.skip('cargo is not on the PATH'); return; }
  const TYPE = 'TYPE Fighter = record[hp: i64, x: i64, walkDir: i64, name: text, queued: text | none, speed: f64, type: i64, a: i64, b: i64, c: i64, d: i64, e: i64]\n  CITED assumption the test: a fighter with twelve fields\n';
  const dir = project({ 'defs/game.def.sir': TYPE, 'src/hurt.mjs': 'export function hurt(f, dmg) { return { ...f, hp: Math.max(0, f.hp - dmg), queued: f.hp - dmg <= 0 ? null : f.queued, speed: f.speed / 2 }; }\n',
    'hurt.sir': 'SIG hurt(f: Fighter, dmg: i64) -> Fighter\nENVELOPE any fighter and a damage of 0 or more.\nR1 The answer is f with hp lowered by dmg, never below 0.\nR2 When hp reaches 0, queued becomes none.\nR3 speed is halved.\n' });
  const f = (hp: number, queued: string | null, speed: number) => ({ hp, x: 3, walkDir: -1, name: 'Ryu "the é"', queued, speed, type: 2, a: 1, b: 2, c: 3, d: 4, e: 5 });
  const rows = Array.from({ length: 30 }, (_, i) => [f(i * 7, i % 3 ? 'kick' : null, [1.5, 0, 0.1, 1e300, 3][i % 5]), [0, 5, 50, 500][i % 4]]);
  const l = rdv(dir, ['lock', 'src/hurt.mjs', 'hurt', '--rules', 'hurt.sir', '--inputs', inputs(dir, 'in.json', rows)]); assert.equal(l.code, 0, l.all);
  const staged = rdv(dir, ['port', 'hurt', '--lang', 'rust']); assert.equal(staged.code, 0, staged.all); assert.match(staged.out, /SIG pub fn hurt\(f: &Fighter, dmg: i64\) -> Fighter/);
  const port = join(dir, '.rederive/units/hurt/port/rust'); const lib = readFileSync(join(port, 'types.rs'), 'utf8');
  assert.match(lib, /#\[derive\(Debug, Clone, PartialEq\)\]\npub struct Fighter \{\n {4}pub hp: i64,\n {4}pub x: i64,\n {4}pub walk_dir: i64,\n {4}pub name: String,\n {4}pub queued: Option<String>,\n {4}pub speed: f64,\n {4}pub type_: i64,/, 'named fields, snake case, a keyword not used as a name');
  assert.match(readFileSync(join(port, 'task.md'), 'utf8'), /Begin your file with {2}use crate::types::\{Fighter\};/);
  const crate = (body: string, head = 'use crate::types::Fighter;') => ({ 'hurt.rs': `${head}\n\npub fn hurt(f: &Fighter, dmg: i64) -> Fighter {\n${body}\n}\n` });
  const put = (i: number, files: Record<string, string>) => { for (const [name, text] of Object.entries(files)) { const to = join(port, `emit_${i}`, name); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); } };
  put(1, crate('    let hp = (f.hp - dmg).max(0);\n    Fighter { hp, queued: if hp == 0 { None } else { f.queued.clone() }, speed: f.speed / 2.0, ..f.clone() }'));
  put(2, crate('    let mut g = f.clone();\n    g.hp = (f.hp - dmg).max(0);\n    g.speed = f.speed / 2.0;\n    g'));   // forgets R2
  const bad = rdv(dir, ['port', 'hurt', '--lang', 'rust', '--grade']); assert.equal(bad.code, 1, bad.all); assert.match(bad.out, /builder 1: visible (\d+)\/\1, held back (\d+)\/\2\n/); assert.match(bad.out, /builder 2: .*MISSES/); assert.match(bad.out, /queued:null/);
  // a builder that brings its own idea of the type does not build: the type is the declared one, and it is the judge's
  put(2, crate('    Fighter { hp: f.hp - dmg }', '#[derive(Clone)]\npub struct Fighter { pub hp: i64 }'));
  const own = rdv(dir, ['port', 'hurt', '--lang', 'rust', '--grade']); assert.equal(own.code, 1, own.all); assert.match(own.out, /builder 2: does not build/);
  put(2, crate('    let hp = if f.hp > dmg { f.hp - dmg } else { 0 };\n    let mut g = f.clone();\n    g.hp = hp;\n    if hp == 0 { g.queued = None; }\n    g.speed = f.speed * 0.5;\n    g'));
  const good = rdv(dir, ['port', 'hurt', '--lang', 'rust', '--grade']); assert.equal(good.code, 0, good.all); assert.match(good.out, /hurt in Rust: 2 of 2 independent builds/);
  const asm = rdv(dir, ['assemble', '--lang', 'rust', '--out', 'rust/game_words', '--name', 'game-words']); assert.equal(asm.code, 0, asm.all); assert.match(asm.out, /1 graded word\(s\).*and 1 named type\(s\)/); assert.match(asm.out, /use game_words::\{Fighter, hurt\}/);
  assert.match(readFileSync(join(dir, 'rust/game_words/src/types.rs'), 'utf8'), /pub struct Fighter/); assert.match(readFileSync(join(dir, 'rust/game_words/src/lib.rs'), 'utf8'), /pub mod types;\npub use types::\*;/);
  // an unnamed wide record is still refused, and now the advice is to name it
  const wide = project({ 'w.mjs': 'export function age(f) { return f.a + 1; }\n', 'w.sir': 'SIG age(f: record[a: i64, b: i64, c: i64, d: i64, e: i64, g: i64, h: i64, i: i64, j: i64]) -> i64\nENVELOPE any nine whole numbers.\nR1 The answer is a plus one.\n' });
  assert.equal(rdv(wide, ['lock', 'w.mjs', 'age', '--rules', 'w.sir', '--inputs', inputs(wide, 'in.json', Array.from({ length: 12 }, (_, k) => [{ a: k, b: 1, c: 2, d: 3, e: 4, g: 5, h: 6, i: 7, j: 8 }]))]).code, 0);
  assert.match(rdv(wide, ['port', 'age', '--lang', 'rust']).all, /an unnamed record or tuple of 9 values.*Give the shape a name: declare it once under defs\//);
});
test('a language driver is installed on its own: Python is not there until rdv driver add, and then a word is ported and graded through it', (t) => {
  if (!HAS('python3')) { t.skip('python3 is not on the PATH'); return; }
  const home = mkdtempSync(join(tmpdir(), 'rdv-drivers-home-')); const run = (dir: string, args: string[], input?: string) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', input, timeout: 120_000, env: { ...process.env, REDERIVE_HOME: home } }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr }; };
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': PORT_RULES, '.rederive/config.json': '{ "mode": "full" }\n' });
  assert.equal(run(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const before = run(dir, ['port', 'shippingCost', '--lang', 'python']); assert.equal(before.code, 2); assert.match(before.all, /no driver for "python" is installed on this machine/); assert.match(before.all, /can be ported to on this machine: rust/);
  // a folder that is not a driver, and a driver that brings other code with it, are refused before anything is replaced
  const junk = project({ 'package.json': '{ "name": "x", "version": "1.0.0" }\n' }); assert.match(run(dir, ['driver', 'add', junk]).all, /has no driver\.mjs: it is not a language driver/);
  const heavy = project({ 'package.json': '{ "name": "x", "version": "1.0.0", "dependencies": { "left-pad": "1" } }\n', 'driver.mjs': 'export default () => ({});\n' }); assert.match(run(dir, ['driver', 'add', heavy]).all, /A driver is part of the judge and brings no other code with it/);
  const half = project({ 'driver.mjs': 'export default () => ({ api: 1, id: "half", name: "Half", version: "0", files: ["*.h"], watch: [".h"], toolchain() { return { ok: true }; } });\n' }); assert.match(run(dir, ['driver', 'add', half]).all, /it has no native \(a function\)/);
  const old = project({ 'driver.mjs': 'export default () => ({ api: 7 });\n' }); assert.match(run(dir, ['driver', 'add', old]).all, /written for driver api 7, and this rdv speaks api 1/);
  const add = run(dir, ['driver', 'add', join(DRIVERS, 'python')]); assert.equal(add.code, 0, add.all); assert.match(add.out, /Installed the Python driver 0\.1\.0 \(--lang python\)/); assert.match(add.out, /Python itself is here: Python 3\./);
  assert.match(run(dir, ['driver']).out, /python {3}Python driver 0\.1\.0 \(installed, [0-9a-f]{12}…\)/); assert.deepEqual(JSON.parse(readFileSync(join(home, 'drivers', 'watch.json'), 'utf8')).sort(), ['.py', '.rs', 'cargo', 'pip ', 'python', 'rustc']);
  const staged = run(dir, ['port', 'shippingCost', '--lang', 'python']); assert.equal(staged.code, 0, staged.all); assert.match(staged.out, /SIG def shipping_cost\(cents: float, type_: str\) -> int \| None/, 'a Python keyword is not used as a name');
  const py = readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.python.sir'), 'utf8'); assert.match(py, /^UNIT shipping_cost\nLANG python\nPRIMARY-SHA256 [0-9a-f]{64}\nSIG def shipping_cost/); assert.match(py, /\/\/ floors toward minus infinity/);
  assert.match(readFileSync(join(portDir(dir, 'python'), 'task.md'), 'utf8'), /WRITE one Python module at:\n.*emit_<i>\/shipping_cost\.py/); assert.equal(run(dir, ['status']).code, 0, 'the unit validates with a Python language file');
  emitTo(dir, 'python', 1, PY('    if cents >= 5000:\n        return 0\n    return 500 if type_ == "US" else 1500'));
  // a float where a whole number is declared is a wrong answer in Python, whatever it equals; and what the word prints is not an answer
  emitTo(dir, 'python', 2, PY('    print("working")\n    if cents >= 5000:\n        return 0.0\n    return 500 if type_ == "US" else 1500'));
  const bad = run(dir, ['port', 'shippingCost', '--lang', 'python', '--grade']); assert.equal(bad.code, 1, bad.all); assert.match(bad.out, /builder 1: visible \d+\/\d+, held back \d+\/\d+\n/); assert.match(bad.out, /builder 2: .*MISSES/); assert.match(bad.out, /it gave {3}"<it returned a float where i64 is declared>"|it returned a float, which fits none/);
  emitTo(dir, 'python', 2, PY('    return 0 if cents >= 5000 else (500 if type_ == "US" else 1500)'));
  emitTo(dir, 'python', 3, PY('    import nothing_like_this'));   // not in the plan: only the staged builders are graded
  const good = run(dir, ['port', 'shippingCost', '--lang', 'python', '--grade']); assert.equal(good.code, 0, good.all); assert.match(good.out, /shippingCost in Python: 2 of 2 independent builds, made from the contract alone, match all \d+ held-back answers/); assert.match(good.out, /rdv assemble --lang python --out/);
  const port = JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')).ports.python; assert.equal(port.verified, true); assert.equal(port.driver.id, 'python'); assert.match(port.driver.sha256, /^[0-9a-f]{64}$/, 'the receipt names exactly which driver graded it');
  assert.ok(!existsSync(join(portDir(dir, 'python'), 'emit_1', '__pycache__')), 'the judge writes nothing into a builder\'s folder');
  const asm = run(dir, ['assemble', '--lang', 'python', '--out', 'py/words']); assert.equal(asm.code, 0, asm.all); assert.match(asm.out, /one Python package holding 1 graded word/); assert.match(asm.out, /the package imports \(words\)/); assert.match(asm.out, /from words import shipping_cost/);
  assert.match(readFileSync(join(dir, 'py/words/__init__.py'), 'utf8'), /from \.shipping_cost import shipping_cost/); spawnSync('rm', ['-rf', join(dir, 'py')]);
  // a word written in Python by hand is found through the driver's own search, and one with a graded port is left alone
  const after = (cmd: string) => run(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Bash', cwd: dir, tool_input: { command: cmd } }));
  mkdirSync(join(dir, 'py'), { recursive: true }); writeFileSync(join(dir, 'py/words.py'), 'def shipping_cost(cents, country):\n    return 0\n'); assert.equal(after('cat > py/words.py').code, 0, 'it has a graded Python port');
  const lockPath = join(dir, '.rederive/units/shipping_cost/lock.json'); const l = JSON.parse(readFileSync(lockPath, 'utf8')); writeFileSync(lockPath, JSON.stringify({ ...l, ports: {} }));
  const hit = after('cat > py/words.py'); assert.equal(hit.code, 2, hit.all); assert.match(hit.err, /^HAND PORT {2}1 of this project's words has been written in Python by hand:\n {4}shippingCost {2}py\/words\.py/); assert.match(hit.err, /rdv port <name> --lang python/);
  assert.equal(run(dir, ['driver', 'remove', 'python']).code, 0); assert.equal(run(dir, ['port', 'shippingCost', '--lang', 'python']).code, 2, 'and it is gone again');
});
test('a driver may call in this process and answer in plain values, and a language exists for the validator once its driver is installed', () => {
  const home = mkdtempSync(join(tmpdir(), 'rdv-drivers-home-')); const run = (dir: string, args: string[]) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: home } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': PORT_RULES });
  assert.equal(run(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(run(dir, ['driver', 'add', project({ 'driver.mjs': TOY })]).code, 0);
  const staged = run(dir, ['port', 'shippingCost', '--lang', 'toy']); assert.equal(staged.code, 0, staged.all); assert.match(staged.out, /SIG toy shipping_cost\/2/); assert.equal(run(dir, ['status']).code, 0, 'toy is a language here now');
  for (const i of [1, 2]) emitTo(dir, 'toy', i, { 'shipping_cost.toy.mjs': 'export const shipping_cost = (c, t) => (c >= 5000 ? 0 : t === "US" ? 500 : 1500);\n' });
  const good = run(dir, ['port', 'shippingCost', '--lang', 'toy', '--grade']); assert.equal(good.code, 0, good.all); assert.match(good.out, /shippingCost in Toy: 2 of 2 independent builds/);
  // take the driver away and its language file is no longer a language: the unit stops passing the validator
  assert.equal(run(dir, ['driver', 'add', project({ 'driver.mjs': TOY.replace("id: 'toy'", "id: 'toz'").replace("name: 'Toy'", "name: 'Toz'") })]).code, 0); assert.equal(run(dir, ['driver', 'remove', 'toy']).code, 0);
  const gone = run(dir, ['port', 'shippingCost', '--lang', 'toz']); assert.equal(gone.code, 1); assert.match(gone.all, /'toy' is not in the closed language registry/);
});
test('a build that dies or runs on is answered for, never graded on the calls it survived', (t) => {
  if (!HAS('python3')) { t.skip('python3 is not on the PATH'); return; }
  const home = mkdtempSync(join(tmpdir(), 'rdv-drivers-home-')); const run = (dir: string, args: string[]) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: home } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': PORT_RULES });
  assert.equal(run(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(run(dir, ['driver', 'add', join(DRIVERS, 'python')]).code, 0); assert.equal(run(dir, ['port', 'shippingCost', '--lang', 'python']).code, 0);
  emitTo(dir, 'python', 1, PY('    import os\n    os._exit(9)'));   // the process is gone on every call
  emitTo(dir, 'python', 2, PY('    import os\n    os.write(1, b"{\\"ok\\": {\\"t\\": \\"i64\\", \\"v\\": \\"0\\"}}\\n")\n    return 0 if cents >= 5000 else (500 if type_ == "US" else 1500)'));   // writes its own "answers"
  const r = run(dir, ['port', 'shippingCost', '--lang', 'python', '--grade']); assert.equal(r.code, 1, r.all); assert.match(r.out, /builder 1: visible 0\/\d+, held back 0\/\d+ {3}MISSES/); assert.match(r.out, /builder 2: .*MISSES/); assert.match(r.out, /NOT VERIFIED this round\. 0 of 2/);
});
test('rules can be written for a function that is only locked: it becomes a draft, and rules that are code are refused', () => {
  const dir = project({ 'ship.mjs': SHIP, 'rules.txt': RULES, 'code.txt': '1. return cents >= 5000 ? 0 : country === "US" ? 500 : 1500;\n' }); assert.equal(lockShipping(dir).code, 0);
  assert.match(bare(dir).out, /ok {4}shipping\s+locked/);
  const bad = rdv(dir, ['lock', 'shipping', '--rules', 'code.txt']);
  if (bad.code !== 0) { assert.match(bad.all, /The rules cannot go into the contract as written/); assert.match(bare(dir).out, /ok {4}shipping\s+locked/, 'a refusal leaves it as it was'); }
  const r = rdv(dir, ['lock', 'shipping', '--rules', 'rules.txt']); assert.equal(r.code, 0, r.all); assert.match(r.out, /2 rule\(s\) written for shipping/); assert.match(r.out, /^DRAFT {2}shipping/m);
  assert.match(bare(dir).out, /ok {4}shipping\s+draft/);
  const few = rdv(dir, ['build', 'shipping', '--loose']); assert.equal(few.code, 1); assert.match(few.all, /too few to judge a build on/);
});

test('status counts what is held as it is apart from what is built to rules, and --require is a release gate', () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_B); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  writeFileSync(join(dir, 'ship.mjs'), SHIP); assert.equal(lockShipping(dir).code, 0);
  const st = rdv(dir, ['status']); assert.equal(st.code, 0, st.all);
  assert.match(st.out, /Held as it is, no written rules yet:\s+1 locked/); assert.match(st.out, /Built to written rules, not hardened yet:\s+1 pending/); assert.doesNotMatch(st.out, /Hardened:/);
  const gate = rdv(dir, ['status', '--require', 'accepted']); assert.equal(gate.code, 1);
  assert.match(gate.out, /NOT READY: 2 of 2 below "accepted":/); assert.match(gate.out, /^ {2}shippingCost\s+pending\s+src\/shippingCost\.mjs$/m); assert.match(gate.out, /^ {2}shipping\s+locked\s+ship\.mjs$/m);
  const rows = [[4999, 'US'], [5000, 'US'], [5001, 'US'], [250, 'CA'], [250, 'US'], [1, 'GB']].map(([c, k]) => ({ args: [c, k], expected: (c as number) >= 5000 ? 0 : k === 'US' ? 500 : 1500 }));
  writeFileSync(join(dir, 'ratecard.json'), JSON.stringify(rows)); assert.equal(rdv(dir, ['lock', 'shippingCost', '--anchors', 'ratecard.json', '--cite', 'the 2025 printed rate card, p. 3']).code, 0);
  const scoped = rdv(dir, ['status', '--require', 'verified', '--under', 'src']); assert.equal(scoped.code, 0, scoped.all);
  assert.match(scoped.out, /READY: all 1 under src are at "verified" or above/); assert.match(scoped.out, /Hardened:\s+1 verified/); assert.doesNotMatch(scoped.out, /ship\.mjs/);
  assert.equal(rdv(dir, ['status', '--require', 'verified']).code, 1);
  const bad = rdv(dir, ['status', '--require', 'perfect']); assert.equal(bad.code, 2); assert.match(bad.all, /--require takes one of: candidate, attested, accepted, verified/);
});
