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
import { project, rdv, inputs, MANY, GOOD_A, SIR_RULES, HAS_DART } from './locks.test.helpers.mts';
test('an adversary that writes a vertical tab as \\v is still read, and one whose file is not JSON for any other reason is not', async () => {
  const { attackRows } = await import('./locks/locks.mjs'); const said: string[] = [];
  assert.deepEqual(attackRows('[["a\\vb", 1], ["c\\\\vd"]]', (w: string) => said.push(w)), [['a\u000bb', 1], ['c\\vd']], 'an escaped backslash before a v is left alone');
  assert.match(said[0], /wrote a vertical tab as \\v 1 time/); assert.deepEqual(attackRows('[[1]]'), [[1]]);
  assert.throws(() => attackRows('[["a\\qb"]]')); assert.throws(() => attackRows('not json'));
});
test('Dart: a class whose fields are a factory constructor, members of an enum, and replay on hidden cases', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const lib = ['enum Planet {', '  mercury(3.3),', '  venus(48.7),', '  earth(59.7),', '  mars(6.4),', '  jupiter(18980.0),', '  saturn(5680.0);', '', '  final double mass;', '  const Planet(this.mass);', '  double get heavy => mass * 2;', "  String label(String prefix) => '$prefix-$name';", '  static Planet parse(String s) => values.byName(s);', '}', '',
    '// the way freezed writes a data class: its fields are the parameters of a factory that hands on to another class',
    "mixin _$User { String get name => throw UnimplementedError(); int get age => throw UnimplementedError(); }",
    'class User with _$User {', '  const factory User({required String name, required int age}) = _User;', '}',
    'class _User implements User {', '  @override', '  final String name;', '  @override', '  final int age;', '  const _User({required this.name, required this.age});', '}', '',
    "String describe(User u) => '${u.name}:${u.age}';", 'User older(User u, {int by = 1}) => User(name: u.name, age: u.age + by);', ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: gapfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/model.dart': lib, '.gitignore': '.dart_tool/\n.rederive/harness/\n' });
  const dart = process.env.RDV_DART || 'dart'; assert.equal(spawnSync(dart, ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const lock = (fn: string, ins: unknown[]) => { const r = rdv(dir, ['lock', 'lib/model.dart', fn, '--inputs', inputs(dir, `${fn.replace('.', '_')}.json`, ins as unknown[][])]); assert.equal(r.code, 0, r.all); };
  const oracle = (u: string) => JSON.parse(readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8'));
  const users = Array.from({ length: 30 }, (_, i) => [{ name: `n${i % 4}`, age: i }]);
  lock('describe', users); assert.equal(oracle('describe').sig, 'describe(u: record[name: text, age: i64]) -> text'); assert.match(JSON.stringify(oracle('describe')), /"v":"n1:1"/);
  lock('older', users.map(([u], i) => [u, i % 3])); assert.equal(oracle('older').sig, 'older(u: record[name: text, age: i64], by: i64) -> record[name: text, age: i64]');
  // a member of an enum is called on one of its values, which crosses as its name; a static one is called on nothing
  const P = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'];
  lock('Planet.heavy', P.map((p) => [p])); assert.equal(oracle('planet_heavy').sig, 'planet_heavy(self: enum[mercury, venus, earth, mars, jupiter, saturn]) -> f64');
  lock('Planet.label', P.flatMap((p) => [[p, 'a'], [p, 'b'], [p, '']])); assert.match(JSON.stringify(oracle('planet_label')), /"v":"b-earth"/);
  lock('Planet.parse', [...P.map((p) => [p]), ['pluto'], [''], ['Earth'], ['earth ']]); assert.equal(oracle('planet_parse').sig, 'planet_parse(s: text) -> enum[mercury, venus, earth, mars, jupiter, saturn]'); assert.match(JSON.stringify(oracle('planet_parse')), /"t":"throw"/);
  assert.equal(rdv(dir, ['locks', '--quiet']).code, 0);
  // replay: what the package was resolved to is never committed, and is carried into the earlier commit; a word that is not
  // JavaScript is judged on this machine
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  assert.equal(git('ls-files', '.dart_tool').stdout.trim(), '');
  writeFileSync(join(dir, 'lib/model.dart'), lib.replace("'${u.name}:${u.age}'", "u.name + ':' + u.age.toString()")); const same = rdv(dir, ['replay', '--local', 'describe', 'older']);
  assert.equal(same.code, 0, same.all); assert.match(same.out, /same {5}describe/); assert.match(same.out, /same {5}older/);
  writeFileSync(join(dir, 'lib/model.dart'), lib.replace('age: u.age + by', 'age: u.age + by + (u.age > 20 ? 1 : 0)')); const moved = rdv(dir, ['replay', '--local', 'describe', 'older']);
  assert.equal(moved.code, 1); assert.match(moved.out, /CHANGED {2}older/); assert.match(moved.out, /same {5}describe/);
});
test('Dart: a class is made by its constructor\'s own order, not by the order its fields are declared in', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  // found by asking the question: fields y, x with Point(this.x, this.y) were handed over swapped, and x_of answered y
  const lib = ['class Point {', '  final int y;', '  final int x;', '  Point(this.x, this.y);', '}', '',
    'class Mixed {', '  final String label;', '  final int n;', '  int extra = 0;', '  Mixed(this.n, {required this.label});', '}', '',
    'int xOf(Point p) => p.x;', 'Point flip(Point p) => Point(p.y, p.x);', "String show(Mixed m) => '${m.label}:${m.n}:${m.extra}';", ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: orderfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/p.dart': lib });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const pts = Array.from({ length: 8 }, (_, i) => [{ y: (i + 1) * 10, x: i + 1 }]); const oracle = (u: string) => JSON.stringify(JSON.parse(readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8')));
  const lock = (fn: string, ins: unknown[][]) => { const r = rdv(dir, ['lock', 'lib/p.dart', fn, '--inputs', inputs(dir, `${fn}.json`, ins)]); assert.equal(r.code, 0, r.all); return r; };
  const x = lock('xOf', pts); assert.match(x.out, /xOf\(\{y:10, x:1\}\) {2}-> {2}1\b/, 'x is x');
  lock('flip', pts); assert.match(oracle('flip'), /\["y",\{"t":"i64","v":"1"\}\],\["x",\{"t":"i64","v":"10"\}\]/, 'and what is answered is read back by name');
  // a constructor that takes one field by position and one by name, and a field it does not take at all, which is set afterwards
  lock('show', Array.from({ length: 8 }, (_, i) => [{ label: `L${i}`, n: i, extra: i * 2 }])); assert.match(oracle('show'), /"v":"L3:3:6"/);
});
test('Dart: a class built on another class of the project holds that class\'s fields too, and is made through its own constructor', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const lib = ['abstract class Animal {', '  final String name;', '  const Animal(this.name);', '}', '',
    'class Dog extends Animal {', '  final int legs;', '  const Dog(super.name, this.legs);', "  String say() => '$name on $legs';", '}', '',
    'class Pup extends Dog {', '  final bool loud;', '  const Pup({required String name, required this.loud}) : super(name, 4);', '}', '',
    "String describe(Dog d) => '${d.name}:${d.legs}';", 'Dog grow(Dog d) => Dog(d.name, d.legs + 1);', "String pup(Pup p) => '${p.name}:${p.legs}:${p.loud}';",
    'class Screen extends Widget {', '  int k = 0;', '  int twice(int n) => n * 2;', '}', 'class Widget {', '  final Object _key = 1;', '}', ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: kinfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/kin.dart': lib });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const oracle = (u: string) => JSON.parse(readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8'));
  const lock = (fn: string, ins: unknown[][]) => rdv(dir, ['lock', 'lib/kin.dart', fn, '--inputs', inputs(dir, `${fn.replace('.', '_')}.json`, ins)]);
  const dogs = Array.from({ length: 8 }, (_, i) => [{ name: `d${i}`, legs: i }]);
  const d = lock('describe', dogs); assert.equal(d.code, 0, d.all); assert.equal(oracle('describe').sig, 'describe(d: record[name: text, legs: i64]) -> text'); assert.match(JSON.stringify(oracle('describe')), /"v":"d3:3"/);
  const g = lock('grow', dogs); assert.equal(g.code, 0, g.all); assert.match(JSON.stringify(oracle('grow')), /\["name",\{"t":"text","v":"d2","cu":"utf8"\}\],\["legs",\{"t":"i64","v":"3"\}\]/);
  // a method of the class is called on the class, which is handed over with what it holds from above
  const s = lock('Dog.say', dogs); assert.equal(s.code, 0, s.all); assert.equal(oracle('dog_say').sig, 'dog_say(self: record[name: text, legs: i64]) -> text'); assert.match(JSON.stringify(oracle('dog_say')), /"v":"d5 on 5"/);
  // a constructor that does not take a field it holds from above cannot make the class as it is handed over, and says which
  const p = lock('pup', Array.from({ length: 8 }, (_, i) => [{ name: `p${i}`, legs: 4, loud: i % 2 === 0 }])); assert.notEqual(p.code, 0); assert.match(p.all, /legs/);
  // a class above that keeps something private is not plain data, and neither is what is built on it
  const w = lock('Screen.twice', [[1], [2], [3], [4], [5]]); assert.equal(w.code, 2); assert.match(w.all, /the class Widget keeps something of its own \(_key\)/);
});
test('Dart: an enum is declared once as a definition and named in the SIG, and a function with few possible inputs is held completely', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const lib = ['enum Planet { mercury, venus, earth, mars, jupiter, saturn }', 'enum Light { red, amber, green }', 'class Trip { final Planet to; final Light? signal; Trip(this.to, this.signal); }',
    'bool rocky(Planet p) => p.index < 4;', 'Light next(Light l) => Light.values[(l.index + 1) % 3];', "String go(Light l, bool late) => l == Light.green || (l == Light.amber && late) ? 'go' : 'stop';",
    "String plan(Trip t) => '${t.to.name}/${t.signal?.name}';", ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: enumfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/m.dart': lib });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const lock = (fn: string, ins: unknown[][]) => rdv(dir, ['lock', 'lib/m.dart', fn, '--inputs', inputs(dir, `${fn}.json`, ins)]);
  const oracle = (u: string) => JSON.parse(readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8'));
  // the enum is written into the project's definitions, cited to the file that declares it, and the SIG names it
  const P = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'];
  const r = lock('rocky', [...P.map((p) => [p]), ['pluto']]); assert.equal(r.code, 0, r.all); assert.match(r.out, /Declared Planet in defs\/dart_enums\.def\.sir, from lib\/m\.dart: mercury, venus, earth, mars, jupiter, saturn\./);
  const defs = readFileSync(join(dir, 'defs/dart_enums.def.sir'), 'utf8'); assert.match(defs, /TYPE Planet = enum\[mercury, venus, earth, mars, jupiter, saturn\]\n {2}CITED document lib\/m\.dart, enum Planet\n {2}AS-OF sha256:[0-9a-f]{64} /);
  assert.match(r.out, /Takes: {3}p \(Planet\)/); assert.equal(oracle('rocky').sig, 'rocky(p: enum[mercury, venus, earth, mars, jupiter, saturn]) -> bool'); assert.match(r.out, /Complete: these are all 6 of the inputs/);
  assert.equal(oracle('rocky').frozen.length + oracle('rocky').heldout.length, 6, 'a name that is no value of the enum is not an input');
  // three inputs are all there are: fewer than five, and held completely
  const n = lock('next', [['red'], ['amber'], ['green']]); assert.equal(n.code, 0, n.all); assert.match(n.out, /Complete: these are all 3 of the inputs it can be given\. Nothing it does is unrecorded\./);
  assert.equal(oracle('next').sig, 'next(l: enum[red, amber, green]) -> enum[red, amber, green]');
  // some of the few left out: refused, and the ones missing are named
  const part = lock('go', [['red', true], ['green', false]]); assert.equal(part.code, 1); assert.match(part.all, /it can be given only 6 different input\(s\), and 4 of them are not recorded: \["red",false\]/);
  const all = lock('go', ['red', 'amber', 'green'].flatMap((l) => [[l, true], [l, false]])); assert.equal(all.code, 0, all.all); assert.match(all.out, /Complete: these are all 6/);
  // an enum inside a class, and one that may be absent; twenty of twenty-four recorded says which are not
  const trips = P.flatMap((p) => ['red', 'amber', 'green', null].map((l) => [{ to: p, signal: l }])); const pl = lock('plan', trips.slice(0, 20)); assert.equal(pl.code, 0, pl.all);
  assert.match(pl.out, /It can be given 24 different inputs in all, and 4 of them are not recorded/); assert.equal((defs.match(/TYPE /g) ?? []).length, 1); assert.equal((readFileSync(join(dir, 'defs/dart_enums.def.sir'), 'utf8').match(/TYPE /g) ?? []).length, 2, 'each enum is declared once');
  // a blind build of a word with nothing to hold back is refused, saying why
  writeFileSync(join(dir, 'next.sir'), 'SIG next(l: Light) -> Light\nENVELOPE l is a light.\nDEPENDS-ON none\nDESCRIPTION The light after this one.\nBEHAVIOR\nR1 red gives amber, amber gives green, green gives red.\n');
  const b = rdv(dir, ['build', 'next', '--rules', 'next.sir']); assert.notEqual(b.code, 0); assert.match(b.all, /every one of them is recorded\. There is nothing to hold back from a builder/);
  // the enum changes in the source: the next lock that uses it is refused until the definition is changed to match
  writeFileSync(join(dir, 'lib/m.dart'), lib.replace('red, amber, green', 'red, amber, green, blue') + 'bool isRed(Light l) => l == Light.red;\n');
  const ch = lock('isRed', [['red'], ['amber'], ['green'], ['blue']]); assert.notEqual(ch.code, 0); assert.match(ch.all, /Light is already declared as {2}Light = enum\[red, amber, green\] {2}and the source says {2}Light = enum\[red, amber, green, blue\]/);
  assert.equal(rdv(dir, ['locks', '--quiet']).code, 0);
});
test('a Dart word is built blind: the room holds the Dart signature and the shapes as data, and each build is graded by running it', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const lib = ['class Wallet {', '  int coins;', '  int spent;', '  Wallet(this.coins, this.spent);', '  int get total => coins + spent;', '}', '',
    'int spend(Wallet w, int cost) {', "  if (cost < 0 || w.coins < cost) throw StateError('the wallet cannot pay that');", '  w.coins -= cost;', '  w.spent += cost;', '  return w.coins;', '}', ''].join('\n');
  const rules = ['SIG spend(w: record[coins: i64, spent: i64], cost: i64) -> i64', 'ENVELOPE w is a wallet of two whole numbers and cost is a whole number; any of them may be negative.', 'DEPENDS-ON none', 'DESCRIPTION Take a cost out of a wallet and note it as spent, if the wallet can pay it.', 'BEHAVIOR',
    "R1 When cost is below zero, or the wallet's coins are fewer than cost, it throws and the wallet is left exactly as it was.", 'R2 Otherwise the wallet is changed: its coins go down by cost and its spent goes up by cost. The answer is the coins after the change.', ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: dartfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/shop.dart': lib, 'rules/spend.sir': rules });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const rows: unknown[][] = []; for (const c of [0, 1, 5, 10, 100]) for (const sp of [0, 7]) for (const cost of [0, 1, 5, 6, 10, 11, 100, -1]) rows.push([{ coins: c, spent: sp }, cost]);
  const l = rdv(dir, ['lock', 'lib/shop.dart', 'spend', '--rules', 'rules/spend.sir', '--inputs', inputs(dir, 'w.json', rows)]); assert.equal(l.code, 0, l.all);
  const st = rdv(dir, ['build', 'spend']); assert.equal(st.code, 0, st.all);
  const room = (i: number) => join(dir, `.rederive/units/spend/build/room-${i}`); const brief = readFileSync(join(room(1), 'BRIEF.md'), 'utf8');
  assert.match(brief, /with exactly this signature: {3}int spend\(Wallet w, int cost\)/); assert.match(brief, /emit\.dart/); assert.doesNotMatch(brief, /export function/);
  // the shapes are handed over as data only: the project's own class, with whatever else it carries, is never shown
  const types = readFileSync(join(room(1), 'types.dart'), 'utf8'); assert.match(types, /class Wallet \{\n {2}int coins;\n {2}int spent;\n {2}Wallet\(this\.coins, this\.spent\);\n\}/); assert.doesNotMatch(types, /total/);
  assert.equal(existsSync(join(room(1), 'shop.dart')), false);
  const good = "import 'types.dart';\n\nint spend(Wallet w, int cost) {\n  if (cost < 0 || w.coins < cost) { throw ArgumentError('no'); }\n  w.coins = w.coins - cost;\n  w.spent = w.spent + cost;\n  return w.coins;\n}\n";
  writeFileSync(join(room(1), 'emit.dart'), good); writeFileSync(join(room(2), 'emit.dart'), good.replace("throw ArgumentError('no')", "throw StateError('cannot')"));
  writeFileSync(join(room(3), 'emit.dart'), good.replace('  w.spent = w.spent + cost;\n', ''));   // answers the same number, and forgets to note what was spent
  const g = rdv(dir, ['build', 'spend', '--grade']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /builder 1: visible 53\/53, held back 27\/27/); assert.match(g.out, /builder 3: .*MISSES/, 'a build that returns the right number and leaves the wallet wrong is caught'); assert.match(g.out, /^PENDING {2}spend/m);
  // a build that does not compile is one broken build, said once, and not a crash
  writeFileSync(join(room(3), 'emit.dart'), good.replace('return w.coins;', 'return w.coins')); const b = rdv(dir, ['build', 'spend', '--grade']); assert.equal(b.code, 0, b.all); assert.match(b.out, /builder 3: .*(does not build|MISSES|broken)/i);
});
test('in a word\'s file, a helper counts as stated only when the held function reaches it', () => {
  const src = 'const band = (n) => (n > 100 ? 3 : n > 10 ? 2 : n > 0 ? 1 : 0);\nconst unrelated = (n) => (n > 5 ? "a" : n > 3 ? "b" : n > 1 ? "c" : "d");\nexport function tier(n) { return band(n) > 1 ? "high" : "low"; }\nexport function other(n) { return unrelated(n); }\n';
  const dir = project({ 'src/tier.mjs': src }); assert.equal(rdv(dir, ['lock', 'src/tier.mjs', 'tier', '--inputs', inputs(dir, 'in.json', Array.from({ length: 40 }, (_, i) => [i * 7 - 20]))]).code, 0);
  const g = rdv(dir, ['glue']).out; assert.match(g, /src\/tier\.mjs:2 {2}unrelated/, 'a helper of an unheld function is not how the word is written'); assert.doesNotMatch(g, /src\/tier\.mjs:1 {2}band/, 'the helper the word calls is');
  assert.match(g, /Stated: 57% of this project's decisions are in a word \(8 of 14\)/);
});
test('a table several contracts share is declared once; a contract whose copy is out of step carries debt until it is synced', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.sir': SIR_RULES, 'defs/rates.def.sir': 'TABLE RATE by country (matched exactly, case and all)\n  US -> 500\n  OTHER -> 1500\n  CITED decision the owner 2026-11-16: the rate card\n' });
  const l = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.sir', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(l.code, 0, l.all);
  assert.doesNotMatch(l.out, /is declared for the whole project/, 'in step: no debt'); assert.match(rdv(dir, ['defs']).out, /RATE {3}a table[^\n]*\n[^\n]*\n {4}used by 1 word\(s\): shippingCost/);
  // the declaration gains a row: the contract that carries the table is named at once
  writeFileSync(join(dir, 'defs/rates.def.sir'), readFileSync(join(dir, 'defs/rates.def.sir'), 'utf8').replace('  OTHER -> 1500\n', '  CA -> 900\n  OTHER -> 1500\n'));
  const shown = rdv(dir, ['show', 'shippingCost']); assert.match(shown.out, /TABLE RATE is declared for the whole project in defs\/rates\.def\.sir, and this contract's copy is out of step with it \(1 row\(s\) it lacks: CA -> 900\)\. Bring it in step: rdv defs --sync shippingCost/);
  const defs = rdv(dir, ['defs']); assert.equal(defs.code, 1); assert.match(defs.out, /CHANGED since 1 of them were recorded: shippingCost/);
  const sync = rdv(dir, ['defs', '--sync', 'shippingCost']); assert.equal(sync.code, 0, sync.all); assert.match(sync.out, /TABLE RATE now has the rows declared in defs\//); assert.match(readFileSync(join(dir, 'rules.sir'), 'utf8'), /^TABLE RATE by country \(matched exactly, case and all\)\n {2}US -> 500\n {2}CA -> 900\n {2}OTHER -> 1500$/m);
  assert.equal(rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.sir']).code, 0); assert.doesNotMatch(rdv(dir, ['show', 'shippingCost']).out, /is declared for the whole project/); assert.equal(rdv(dir, ['defs']).code, 0);
});
