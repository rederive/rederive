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
import { project, rdv, inputs, HAS_GO, HAS_DART } from './locks.test.helpers.mts';
test('an answer too large to be evidence is not recorded, and a recorded input can be forgotten for a stated reason', () => {
  const dir = project({ 'src/run.mjs': 'export function run(n) { return n > 100000 ? [] : Array.from({ length: n }, (_, i) => i); }\n' });
  const small = Array.from({ length: 40 }, (_, i) => [i]); assert.equal(rdv(dir, ['lock', 'src/run.mjs', 'run', '--inputs', inputs(dir, 'in.json', small)]).code, 0);
  const big = rdv(dir, ['lock', 'run', '--inputs', inputs(dir, 'big.json', [[90000]])]); assert.equal(big.code, 1);
  assert.match(big.all, /run: the answer for [^\n]* is \d+\.\d MB as recorded\. An answer that size is no use as evidence and is not kept/); assert.match(rdv(dir, ['show', 'run']).out, /Held by: 40 recorded answers/, 'nothing was recorded');
  const noWhy = rdv(dir, ['lock', 'run', '--forget', inputs(dir, 'f.json', [[3], [4]])]); assert.equal(noWhy.code, 2); assert.match(noWhy.all, /say why these inputs are not kept/);
  const f = rdv(dir, ['lock', 'run', '--forget', inputs(dir, 'f.json', [[3], [4]]), '--reason', 'these two were recorded by mistake in a trial']); assert.equal(f.code, 0, f.all);
  assert.match(f.out, /run: 2 recorded input\(s\) forgotten\. Reason: these two were recorded by mistake in a trial/); assert.match(f.out, /run: 40 -> 38 recorded answers/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, '.rederive/units/run/lock.json'), 'utf8')).extra.forgotten.map((x: { inputs: number; reason: string }) => [x.inputs, x.reason]), [[2, 'these two were recorded by mistake in a trial']]);
  assert.match(rdv(dir, ['lock', 'run', '--forget', inputs(dir, 'g.json', [[999]]), '--reason', 'an input that was never recorded']).all, /none of those inputs is recorded for this word/);
});
test('a Go function is held by running it: answers and returned errors are recorded, an edit is a STOP, and what it changes is seen', { skip: HAS_GO ? false : 'Go is not installed' }, () => {
  const shop = 'package shop\n\nimport "errors"\n\ntype Wallet struct {\n\tCoins int\n\tSpent int\n}\n\nvar ErrBroke = errors.New("shop: the wallet cannot pay that")\n\nfunc CanAfford(w Wallet, cost int) bool { return cost >= 0 && w.Coins >= cost }\n\nfunc Spend(w *Wallet, cost int) (int, error) {\n\tif !CanAfford(*w, cost) {\n\t\treturn 0, ErrBroke\n\t}\n\tw.Coins -= cost\n\tw.Spent += cost\n\treturn w.Coins, nil\n}\n\nfunc Zero(b []byte) int {\n\tfor i := range b {\n\t\tb[i] = 0\n\t}\n\treturn len(b)\n}\n';
  const dir = project({ 'go.mod': 'module example.com/gofx\n\ngo 1.21\n', 'shop/shop.go': shop }); const W = 'record[coins: i64, spent: i64]';
  const wallets: unknown[] = []; for (const c of [0, 1, 5, 10, 100]) for (const sp of [0, 7]) for (const cost of [0, 1, 5, 6, 10, 11, 100, -1]) wallets.push([{ coins: c, spent: sp }, cost]);
  const noSig = rdv(dir, ['lock', 'shop/shop.go', 'CanAfford', '--inputs', inputs(dir, 'w.json', wallets)]); assert.equal(noSig.code, 2); assert.match(noSig.all, /CanAfford is a Go function\. Say what it takes and answers, in SIR types/);
  const a = rdv(dir, ['lock', 'shop/shop.go', 'CanAfford', '--sig', `can_afford(w: ${W}, cost: i64) -> bool`, '--inputs', inputs(dir, 'w.json', wallets)]); assert.equal(a.code, 0, a.all); assert.match(a.out, /^LOCKED {2}CanAfford {3}shop\/shop\.go/m);
  const sp = rdv(dir, ['lock', 'shop/shop.go', 'Spend', '--sig', `spend(w: ${W}, cost: i64) -> i64`, '--inputs', inputs(dir, 'w.json', wallets)]); assert.equal(sp.code, 0, sp.all);
  const z = rdv(dir, ['lock', 'shop/shop.go', 'Zero', '--sig', 'zero(b: bytes) -> i64', '--inputs', inputs(dir, 'z.json', Array.from({ length: 40 }, (_, n) => [{ __t: 'u8', bytes: Array.from({ length: n + 1 }, (_x, i) => i + 1) }]))]); assert.equal(z.code, 0, z.all);
  // what a Go function changes is observed, not declared: a pointer and a slice are seen to change, a struct passed by value is not
  const sir = (u: string) => readFileSync(join(dir, `.rederive/units/${u}/sir/${u}.sir`), 'utf8'); assert.match(sir('spend'), /^KIND STATE$/m); assert.match(sir('spend'), /^STATE mutates w$/m); assert.match(sir('zero'), /^STATE mutates b$/m); assert.match(sir('can_afford'), /^KIND FUNCTIONAL$/m);
  // a returned error is a throw, with its text
  assert.match(readFileSync(join(dir, '.rederive/units/spend/oracles/spend.json'), 'utf8'), /"t": "throw",\s*"msg": "shop: the wallet cannot pay that"/);
  assert.equal(rdv(dir, ['locks', '--quiet']).code, 0);
  writeFileSync(join(dir, 'shop/shop.go'), shop.replace('w.Spent += cost', 'w.Spent += cost + 1')); const stop = rdv(dir, ['locks']); assert.equal(stop.code, 1); assert.match(stop.all, /STOP {2}Spend in shop\/shop\.go/); assert.doesNotMatch(stop.all, /STOP {2}CanAfford/);
  writeFileSync(join(dir, 'shop/shop.go'), shop.replace('w.Coins -= cost', 'w.Coins -= cost +')); assert.match(rdv(dir, ['locks']).all, /shop\/shop\.go does not build:/);
});
test('sweep: shared state that two things started at once can reach is raised; what one owns, or is written once, is a claim', { skip: HAS_GO ? false : 'Go is not installed' }, () => {
  const stats = 'package stats\n\nimport "sync"\n\nvar Hits int\nvar Config = map[string]string{}\nvar Owned int\n\nfunc init() { Config["mode"] = "live" }\n\ntype Counter struct {\n\tmu    sync.Mutex\n\ttotal int\n}\n\nfunc (c *Counter) Add(n int) {\n\tc.mu.Lock()\n\tdefer c.mu.Unlock()\n\tc.bump(n)\n}\n\nfunc (c *Counter) bump(n int) { c.total += n }\n\nfunc (c *Counter) Peek() int { return c.total }\n\nfunc Record() { Hits++ }\n\nfunc Report() int { return Hits }\n\nfunc Mode() string { return Config["mode"] }\n';
  const main = 'package main\n\nimport "example.com/racefx/stats"\n\nfunc serve() {\n\tstats.Record()\n\t_ = stats.Mode()\n}\n\nfunc report() {\n\t_ = stats.Report()\n\t_ = stats.Mode()\n}\n\nfunc own() { stats.Owned = 1; _ = stats.Owned }\n\nfunc main() {\n\tgo serve()\n\tgo report()\n\tgo own()\n\tselect {}\n}\n';
  const dir = project({ 'go.mod': 'module example.com/racefx\n\ngo 1.21\n', 'stats/stats.go': stats, 'main.go': main, 'cmd/tool/main.go': 'package main\n\nimport "example.com/racefx/stats"\n\nfunc main() { stats.Hits = 5 }\n' });
  const r = rdv(dir, ['sweep']); assert.equal(r.code, 1, r.all);
  assert.match(r.out, /2 program\(s\)/, 'each binary is swept on its own: what the tool writes is not shared with the server');
  assert.match(r.out, /stats\.Hits {3}written where concurrent code runs, and reachable from 2 entries \(main\.report, main\.serve\)\n {6}written at stats\/stats\.go:\d+ in stats\.Record; no lock taken there/);
  assert.match(r.out, /OWNED BY ONE ENTRY[^\n]*: 1\n {4}stats\.Owned[^\n]*reached from one entry: main\.own/);
  assert.match(r.out, /WRITTEN ONCE, THEN READ CONCURRENTLY[^\n]*: 1\n {4}stats\.Config[^\n]*every write is reached from an init function/, 'a map filled in by index during start-up is a write');
  assert.match(r.out, /stats\.Counter holds mu, which guards: total/); assert.match(r.out, /stats\.Counter\.Peek takes no lock and reads total\. RAISED: nothing in the type calls it with mu held/);
  assert.match(r.out, /stats\.Counter\.bump takes no lock and writes total\. A CLAIM: the caller holds mu\. Called from 1 method\(s\) of the type, all of which take it \(stats\.Counter\.Add\)/);
  assert.match(r.out, /\n2 raised\.\n/);
  const none = rdv(project({ 'a.txt': 'x' }), ['sweep']); assert.equal(none.code, 2); assert.match(none.all, /there is no Go module here/);
});
test('a Dart function is held by running it: classes, records, lists, maps, null, async and named parameters cross; a change to what it is handed is seen', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const lib = [
    "import 'dart:typed_data';", '',
    'class Wallet {', '  int coins;', '  int spent;', '  Wallet(this.coins, this.spent);', '}', '',
    'class Item {', '  final String name;', '  final double price;', '  final List<String> tags;', '  const Item({required this.name, required this.price, required this.tags});', '}', '',
    'bool canAfford(Wallet w, int cost) => cost >= 0 && w.coins >= cost;', '',
    'int spend(Wallet w, int cost) {', "  if (!canAfford(w, cost)) throw StateError('the wallet cannot pay that');", '  w.coins -= cost;', '  w.spent += cost;', '  return w.coins;', '}', '',
    '// a comment that mentions spend(Wallet w) and must not be read as the declaration',
    'Future<String?> label(Item item, {required bool loud, String? suffix}) async {', "  if (item.tags.isEmpty) return null;", "  final s = '${item.name}:${item.tags.join(\'+\')}${suffix ?? \'\'}';", '  return loud ? s.toUpperCase() : s;', '}', '',
    '({int total, List<int> parts}) split(int n, Map<String, int> weights) {', '  final parts = [for (final k in (weights.keys.toList()..sort())) n * weights[k]!];', '  return (total: parts.fold(0, (a, b) => a + b), parts: parts);', '}', '',
    'Uint8List flip(Uint8List data) {', '  for (var i = 0; i < data.length; i++) { data[i] = 255 - data[i]; }', '  return data;', '}', '',
    'class Counter {', '  int n = 0;', '  int add(int by) { n += by; return n; }', '}', ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: dartfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/shop.dart': lib });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const W = 'record[coins: i64, spent: i64]'; const I = 'record[name: text, price: f64, tags: list[text]]';
  const wallets: unknown[] = []; for (const c of [0, 1, 5, 10, 100]) for (const sp of [0, 7]) for (const cost of [0, 1, 5, 6, 10, 11, 100, -1]) wallets.push([{ coins: c, spent: sp }, cost]);
  const lock = (fn: string, sig: string, ins: unknown[]) => { const r = rdv(dir, ['lock', 'lib/shop.dart', fn, '--sig', sig, '--inputs', inputs(dir, `${fn.replace('.', '_')}.json`, ins)]); assert.equal(r.code, 0, r.all); return r; };
  lock('spend', `spend(w: ${W}, cost: i64) -> i64`, wallets); lock('canAfford', `can_afford(w: ${W}, cost: i64) -> bool`, wallets);
  const items: unknown[] = []; for (const name of ['tea', 'Cake', '']) for (const tags of [[], ['hot'], ['a', 'b']]) for (const loud of [true, false]) for (const suffix of [null, '!']) items.push([{ name, price: 1.5, tags }, loud, suffix]);
  lock('label', `label(item: ${I}, loud: bool, suffix: text | none) -> text | none`, items);
  lock('split', 'split(n: i64, weights: map[text, i64]) -> record[total: i64, parts: list[i64]]', Array.from({ length: 30 }, (_, i) => [i - 3, [{}, { a: 1 }, { b: 2, a: 3 }, { z: 0, m: 5, a: 1 }][i % 4]]));
  lock('flip', 'flip(data: bytes) -> bytes', Array.from({ length: 30 }, (_, n) => [{ __t: 'u8', bytes: Array.from({ length: n + 1 }, (_x, i) => (i * 37) % 256) }]));
  lock('Counter.add', 'counter_add(c: record[n: i64], by: i64) -> i64', Array.from({ length: 30 }, (_, i) => [{ n: i * 3 - 10 }, i - 5]));
  const sir = (u: string) => readFileSync(join(dir, `.rederive/units/${u}/sir/${u}.sir`), 'utf8'); const oracle = (u: string) => readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8');
  // what a Dart function changes is observed: a class handed in and the bytes of a list are seen to change, a function that only reads is not
  assert.match(sir('spend'), /^STATE mutates w$/m); assert.match(sir('flip'), /^STATE mutates data$/m); assert.match(sir('counter_add'), /^STATE mutates c$/m); assert.match(sir('can_afford'), /^KIND FUNCTIONAL$/m); assert.match(sir('label'), /^KIND FUNCTIONAL$/m);
  assert.match(oracle('spend'), /"t": "throw",\s*"msg": "Bad state: the wallet cannot pay that"/, 'a throw is a refusal, with its text');
  assert.match(oracle('label'), /"t": "none"/, 'an async function is awaited, and null is none'); assert.match(oracle('label'), /"v": "CAKE:A\+B!"/, 'named parameters are passed by name');
  assert.match(oracle('split'), /"t": "record"[\s\S]*"total"/, 'a Dart record answers as a record');
  // the SIG is read from the Dart declaration when it is not given: every one of these comes out as it was typed above
  const sigOf = (u: string) => JSON.parse(oracle(u)).sig as string; const typed = Object.fromEntries(['spend', 'can_afford', 'label', 'split', 'flip'].map((u) => [u, sigOf(u)]));
  for (const [fn, u] of [['spend', 'spend'], ['canAfford', 'can_afford'], ['label', 'label'], ['split', 'split'], ['flip', 'flip']]) { const r = rdv(dir, ['lock', 'lib/shop.dart', fn, '--inputs', `${fn}.json`]); assert.equal(r.code, 0, r.all); assert.equal(sigOf(u), typed[u], `${fn}: read from the declaration`); }
  // a class declared in another file of the package is found through the imports, relative or by package name, and made from there
  writeFileSync(join(dir, 'lib/far.dart'), "import 'package:dartfx/shop.dart';\n\nint drain(Wallet w) { final had = w.coins; w.coins = 0; return had; }\n"); const far = rdv(dir, ['lock', 'lib/far.dart', 'drain', '--inputs', inputs(dir, 'far.json', Array.from({ length: 30 }, (_, i) => [{ coins: i, spent: 0 }]))]);
  assert.equal(far.code, 0, far.all); assert.equal(sigOf('drain'), 'drain(w: record[coins: i64, spent: i64]) -> i64'); assert.match(sir('drain'), /^STATE mutates w$/m);
  writeFileSync(join(dir, 'lib/lost.dart'), "import 'package:other/thing.dart';\n\nint weigh(Thing t) => 1;\n"); const lost = rdv(dir, ['lock', 'lib/lost.dart', 'weigh', '--inputs', inputs(dir, 'lost.json', Array.from({ length: 30 }, (_, i) => [{ n: i }]))]);
  assert.equal(lost.code, 2); assert.match(lost.all, /the type Thing is not declared in this file or in a file of this package that it imports/);
  assert.equal(rdv(dir, ['locks', '--quiet']).code, 0);
  writeFileSync(join(dir, 'lib/shop.dart'), lib.replace('w.spent += cost;', 'w.spent += cost + 1;')); const stop = rdv(dir, ['locks']); assert.equal(stop.code, 1); assert.match(stop.all, /STOP {2}spend in lib\/shop\.dart/); assert.doesNotMatch(stop.all, /STOP {2}canAfford/);
  writeFileSync(join(dir, 'lib/shop.dart'), lib.replace('w.coins -= cost;', 'w.coins -= cost +;')); assert.match(rdv(dir, ['locks']).all, /lib\/shop\.dart, or the harness written for it, does not build/);
  // what cannot be held says why
  writeFileSync(join(dir, 'lib/ui.dart'), "import 'package:flutter/material.dart';\n\nint twice(int n) => n * 2;\n"); const fl = rdv(dir, ['lock', 'lib/ui.dart', 'twice', '--sig', 'twice(n: i64) -> i64', '--inputs', inputs(dir, 't.json', Array.from({ length: 30 }, (_, i) => [i]))]);
  assert.equal(fl.code, 1); assert.match(fl.all, /lib\/ui\.dart imports Flutter, and a held word is run on the Dart VM, where Flutter does not exist\. Move the logic into a file that imports no Flutter/);
});
test('a session in a Dart or Go project is told what is different there, and a JavaScript project is told nothing extra', () => {
  const start = (dir: string) => rdv(dir, ['lock-hook'], JSON.stringify({ hook_event_name: 'SessionStart', cwd: dir })).out;
  const d = project({ 'pubspec.yaml': 'name: app\n', '.rederive/config.json': '{"mode":"locks"}' }); const dt = start(d);
  assert.match(dt, /This is a Dart project/); assert.match(dt, /rdv lock lib\/<file>\.dart <function> --inputs/); assert.match(dt, /import no Flutter/); assert.match(dt, /Not there for Dart yet/); assert.doesNotMatch(dt, /This is a Go project/);
  const g = project({ 'go.mod': 'module x\n', '.rederive/config.json': '{"mode":"locks"}' }); assert.match(start(g), /This is a Go project/); assert.match(start(g), /call it locked, never verified/);
  const j = project({ 'package.json': '{}', '.rederive/config.json': '{"mode":"locks"}' }); assert.doesNotMatch(start(j), /This is a (Dart|Go) project/);
});
test('Dart as real projects write it: extension methods, getters, static methods, enums, dates, a class from another file, and what cannot be held says why', { skip: HAS_DART ? false : 'Dart is not installed' }, () => {
  const model = ["enum Kind { phone, desktop, web }", '', "@Deprecated('use (something) else')", 'class Info with Stamp {', '  final String alias;', '  final Kind? kind; // may be absent', '  @Tag(hook: Hook())', '  final bool? download;', '  final DateTime seen;',
    '  const Info({required this.alias, required this.kind, required this.download, required this.seen});', '  static const origin = 1;', '}', 'mixin Stamp {}', 'class Tag { final Object? hook; const Tag({this.hook}); }', 'class Hook { const Hook(); }', '',
    'class Device {', '  final String alias;', '  final Kind kind;', '  final bool download;', '  final Duration age;', '  const Device({required this.alias, required this.kind, required this.download, required this.age});', '}', ''].join('\n');
  const logic = ["import 'package:realfx/model.dart';", '',
    'extension InfoExt on Info {', '  Device toDevice(DateTime now, {List<String> tags = const [], Map<String, int> w = const {}}) {', "    return Device(alias: alias.isEmpty ? 'unknown' : alias, kind: kind ?? Kind.desktop, download: download ?? false, age: now.difference(seen));", '  }', '}', '',
    'extension Size on int {', "  String get readable => this < 1024 ? '$this B' : '${(this / 1024).toStringAsFixed(1)} KB';", '}', '',
    'extension Kinds on Iterable<Kind> {', '  bool get allPhones => every((k) => k == Kind.phone);', '}', '',
    'class Ranker {', '  static List<String> rank(List<String> xs, String first) => [...xs]..sort((a, b) => (b == first ? 1 : 0) - (a == first ? 1 : 0));', '}', '',
    'class Analyzer {', "  String? browser(String ua) => ua.contains('Firefox') ? 'Firefox' : ua.contains('Chrome') ? 'Chrome' : null;", '}', '',
    'class Counter {', '  int _n = 0;', '  int next() => _n++;', '}', '', 'class Base { int held = 0; }', 'class Service extends Base {', '  int twice(int n) => n * 2 + held;', '}', 'class Remote extends Error {', '  int twice(int n) => n * 2;', '}', '',
    'int each(List<int> xs, int Function(int) f) => xs.length;', ''].join('\n');
  const dir = project({ 'pubspec.yaml': 'name: realfx\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n', 'lib/model.dart': model, 'lib/logic.dart': logic });
  assert.equal(spawnSync(process.env.RDV_DART || 'dart', ['pub', 'get', '--offline'], { cwd: dir, encoding: 'utf8' }).status, 0);
  const lock = (fn: string, ins: unknown[]) => rdv(dir, ['lock', 'lib/logic.dart', fn, '--inputs', inputs(dir, `${fn.replace('.', '_')}.json`, ins as unknown[][])]);
  const ok = (fn: string, ins: unknown[]) => { const r = lock(fn, ins); assert.equal(r.code, 0, r.all); return r; };
  const oracle = (u: string) => JSON.parse(readFileSync(join(dir, `.rederive/units/${u}/oracles/${u}.json`), 'utf8'));
  const infos: unknown[] = []; for (const alias of ['Bob', '']) for (const kind of [null, 'phone', 'web']) for (const download of [null, true, false]) for (const seen of ['2024-01-01T00:00:00.000Z', '2024-03-05T10:30:00.000Z']) infos.push([{ alias, kind, download, seen }, '2024-03-05T10:30:01.000Z', ['a'], { a: 1 }]);
  ok('InfoExt.toDevice', infos); const td = oracle('info_ext_to_device');
  // an extension is called on the type it is on; an enum crosses as the name of its value; a date as text, a length of time as microseconds
  assert.equal(td.sig, 'info_ext_to_device(self: record[alias: text, kind: enum[phone, desktop, web] | none, download: bool | none, seen: text], now: text, tags: list[text], w: map[text, i64]) -> record[alias: text, kind: enum[phone, desktop, web], download: bool, age: i64]');
  assert.match(JSON.stringify(td), /"desktop"/); assert.match(JSON.stringify(td), /\["age",\{"t":"i64","v":"1000000"\}\]/);
  ok('Size.readable', Array.from({ length: 30 }, (_, i) => [i * 211])); assert.equal(oracle('size_readable').sig, 'size_readable(self: i64) -> text');
  ok('Kinds.allPhones', [[[]], [['phone']], [['web']], [['phone', 'phone']], [['phone', 'desktop']], [['web', 'phone']], [['desktop']]]); assert.equal(oracle('kinds_all_phones').sig, 'kinds_all_phones(self: list[enum[phone, desktop, web]]) -> bool');
  ok('Ranker.rank', Array.from({ length: 30 }, (_, i) => [['a', 'b', 'c', 'd'].slice(0, i % 5), 'abcd'[i % 4]])); assert.equal(oracle('ranker_rank').sig, 'ranker_rank(xs: list[text], first: text) -> list[text]');
  // a class with nothing in it is made on the spot, and is not an argument
  ok('Analyzer.browser', ['Firefox/1', 'Chrome', 'Safari', '', 'x Chrome y', 'firefox', 'Chrome Firefox'].map((u) => [u])); assert.equal(oracle('analyzer_browser').sig, 'analyzer_browser(ua: text) -> text | none');
  const bad = lock('Kinds.allPhones', [[['tablet']], [['phone']], [['web']], [[]], [['desktop']], [['web', 'web']]]); assert.match(bad.all, /not one of phone, desktop, web: \"tablet\"/, 'a name that is no value of the enum is set aside, and is not the function throwing');
  // what a method answers must depend only on what it is handed
  const c = lock('Counter.next', [[]]); assert.equal(c.code, 2); assert.match(c.all, /the class Counter keeps something of its own \(_n\) that nothing outside it can set or read/);
  // a class built on one that is not written in the project holds what cannot be read; one built on a class of the project holds that class's fields
  const sv = lock('Remote.twice', [[1]]); assert.equal(sv.code, 2); assert.match(sv.all, /the class Remote is built on Error, so what it holds is not written in it/);
  ok('Service.twice', Array.from({ length: 8 }, (_, i) => [{ held: i }, i * 3])); assert.equal(oracle('service_twice').sig, 'service_twice(self: record[held: i64], n: i64) -> i64');
  const f = lock('each', [[[1], 1]]); assert.equal(f.code, 2); assert.match(f.all, /each takes a function \(int Function\(int\) f\), and a function is not data/);
  assert.equal(rdv(dir, ['locks', '--quiet']).code, 0);
});
