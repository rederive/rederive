// A WORD WHOSE HOME IS DART. rdv holds a function by running it. Dart has no reflection where Flutter runs, so nothing can be
// built from a value at run time the way the Go harness does it: the harness for a Dart file is WRITTEN, from two things that are
// both already stated. The contract's SIG says what crosses in SIR types; the function's own Dart declaration says which Dart
// types those are (a record[coins: i64, spent: i64] that the function takes as `Wallet w` is built as a Wallet). The harness is one
// Dart program for each source file, serving every held function of that file by name, started once and kept (sync-process.mjs).
//
// What a Dart word may take and answer: String, int, double, bool, Uint8List, List<T>, Map<String, T>, T?, a Dart record, a class
// whose fields are named as the SIR record's are and whose constructor takes them (positionally in that order, or by name), and
// dynamic for json. A Future is awaited. A throw of anything is a refusal, with its text. An argument is answered back as it was
// left, so a function that changes a class it is handed is seen to (STATE), exactly as in JavaScript and Go.
// A word cannot be in a file that imports Flutter: this runs on the Dart VM, where dart:ui does not exist. That is a rule worth
// having anyway: what is worth holding is logic, and logic that needs a widget to run is not separable from the screen.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative, sep, basename } from 'node:path';
import { encode, decode, parseSig } from '../sir/canon.mjs';
import { syncProcess } from './sync-process.mjs';
import { dartType } from '../words/dart/dartType.mjs';
import { dartDeclaration } from '../words/dart/dartDeclaration.mjs';
import { dartAllFields } from '../words/dart/dartAllFields.mjs';
import { dartEnumValues as enumValues } from '../words/dart/dartEnumValues.mjs';
import { dartCtorOf } from '../words/dart/dartCtorOf.mjs';
import { dartCtorParamName } from '../words/dart/dartCtorParamName.mjs';
import { dartSplitParams } from '../words/dart/dartSplitParams.mjs';
import { dartNoComments } from '../words/dart/dartNoComments.mjs';
import { dartNoAnnotations } from '../words/dart/dartNoAnnotations.mjs';
import { dartClassStatements } from '../words/dart/dartClassStatements.mjs';
import { dartFactoryOf } from '../words/dart/dartFactoryOf.mjs';
/** How a class is made from its fields: the parameters of its constructor, in the order the constructor takes them, each with the
 *  field it sets and whether it is passed by name. A class is made by ITS constructor's order, never by the order its fields are
 *  declared in: Point(this.x, this.y) over fields y, x was being handed y for x. null when it has no constructor that takes anything,
 *  and is made empty with each field then set. A factory that hands on to another class (freezed) is read the same way. */
function ctorPlan(world, cls) { const text = dartNoAnnotations(dartNoComments(world));
  for (const st of dartClassStatements(text, cls) ?? []) { const inner = dartFactoryOf(cls, st) ?? dartCtorOf(cls, st); if (inner === null) continue;
    const params = dartSplitParams(inner).map((p) => ({ name: dartCtorParamName(p.text), named: p.named })); return params.length ? params : null; }
  return null; }
import { dartSig } from '../words/dart/dartSig.mjs';
import { dartImportTarget } from '../words/dart/dartImportTarget.mjs'; import { dartParamName } from '../words/dart/dartParamName.mjs'; import { dartStopVerdict } from '../words/dart/dartStopVerdict.mjs'; import { dartAnswerError } from '../words/dart/dartAnswerError.mjs';
import { optionalAlt } from '../words/dart/optionalAlt.mjs'; import { dartTextForm } from '../words/dart/dartTextForm.mjs'; import { dartCtorFill } from '../words/dart/dartCtorFill.mjs';
import { dartTypeTable } from '../words/dart/dartTypeTable.mjs';
import { dartHarnessUri } from '../words/dart/dartHarnessUri.mjs'; import { dartCallExpression } from '../words/dart/dartCallExpression.mjs'; import { dartHoldRefusal } from '../words/dart/dartHoldRefusal.mjs'; import { dartRoomLines } from '../words/dart/dartRoomLines.mjs';
import { dartArityRefusal } from '../words/dart/dartArityRefusal.mjs'; import { dartDecodeScalar } from '../words/dart/dartDecodeScalar.mjs'; import { dartEncodeScalar } from '../words/dart/dartEncodeScalar.mjs';
import { dartReceiver as receiverOf } from '../words/dart/dartReceiver.mjs';
import { dartShapeOf } from '../words/dart/dartShapeOf.mjs'; import { dartTypesFile } from '../words/dart/dartTypesFile.mjs'; import { dartRoomSignature } from '../words/dart/dartRoomSignature.mjs';
export { dartDeclaration, dartSig };

const dart = () => process.env.RDV_DART || 'dart';
export const isDart = (source) => /\.dart$/.test(source);

/** The package a Dart file belongs to: the nearest pubspec.yaml above it. → { dir, name } */
function packageOf(file) { let d = dirname(file); for (;;) { const p = join(d, 'pubspec.yaml'); if (existsSync(p)) { const n = readFileSync(p, 'utf8').match(/^name:[ \t]*(\S+)/m); if (!n) throw new Error(`${p} names no package`); return { dir: d, name: n[1] }; } const up = dirname(d); if (up === d) throw new Error(`${file} is not inside a Dart package (no pubspec.yaml above it)`); d = up; } }


const CORE = new Set(['DateTime', 'Duration', 'Uri', 'String', 'int', 'double', 'num', 'bool', 'Uint8List', 'List', 'Map', 'dynamic', 'Object', 'void', 'Null', 'Iterable', 'Set']);
/** A Dart type as text. p is the import prefix a class of the project is reached through ('' for none). */
const tx = (t, p = 'target') => (t.record ? `(${[...t.pos.map((x) => tx(x, p)), ...(t.named.length ? [`{${t.named.map(([n, ft]) => `${tx(ft, p)} ${n}`).join(', ')}}`] : [])].join(', ')}${t.pos.length === 1 && !t.named.length ? ',' : ''})` : `${CORE.has(t.name) || !p ? t.name : `${typeof p === 'function' ? p(t.name) : p}.${t.name}`}${t.args.length ? `<${t.args.map((x) => tx(x, p)).join(', ')}>` : ''}`) + (t.nullable ? '?' : '');

// ---- the two directions, as Dart expressions. s is the SIR type, d the Dart type it stands for, x the expression in hand.
const textForm = (d, ctx) => dartTextForm(d?.name ?? null, Boolean(d && !d.record && ctx.isEnum?.(d.name)));
const TEXT_FROM = { date: (x) => `_date(${x})`, uri: (x) => `Uri.parse(_text(${x}))`, enum: (x, d, ctx) => `_enum(${ctx.pre(d.name)}.${d.name}.values, ${x})`, text: (x) => `_text(${x})` };
const TEXT_TO = { date: (x) => `_encText(((${x}) as DateTime).toIso8601String())`, uri: (x) => `_encText((${x}).toString())`, enum: (x) => `_encText(((${x}) as Enum).name)`, text: (x) => `_encText(${x})` };
function decExpr(s, d, x, ctx) {
  if (s.k === 'union') { const at = optionalAlt(s.alts.map((a) => a.k)); if (at < 0) throw new Error('a union other than "T | none" has no Dart form in this driver yet'); return `(_tag(${x}) == 'none' ? null : ${decExpr(s.alts[at], { ...d, nullable: false }, x, ctx)})`; }
  const scalar = dartDecodeScalar(s.k, d?.name ?? null, x); if (scalar !== null) return scalar;
  switch (s.k) {
    case 'text': return TEXT_FROM[textForm(d, ctx)](x, d, ctx);
    case 'list': { const it = d.args?.[0] ?? { name: 'dynamic', args: [] }; return `<${tx(it, ctx.prefix)}>[for (final e${ctx.n} in _list(${x})) ${decExpr(s.item, it, `e${ctx.n++}`, ctx)}]`; }
    case 'map': { const vt = d.args?.[1] ?? { name: 'dynamic', args: [] }; if (s.key.k !== 'text') throw new Error('a map here is keyed by text'); return `<String, ${tx(vt, ctx.prefix)}>{for (final e${ctx.n} in _list(${x})) _text(e${ctx.n}[0]): ${decExpr(s.val, vt, `e${ctx.n++}[1]`, ctx)}}`; }
    case 'tuple': { if (!d.record) throw new Error(`a tuple is a Dart record, and the function declares ${tx(d)}`); const v = `t${ctx.n++}`; return `(() { final ${v} = _list(${x}); return (${s.items.map((it, k) => decExpr(it, d.pos[k], `${v}[${k}]`, ctx)).join(', ')}${s.items.length === 1 ? ',' : ''}); })()`; }
    case 'record': { const v = `r${ctx.n++}`; const field = (n, ft, dt) => decExpr(ft, dt, `_field(${v}, ${JSON.stringify(n)})`, ctx);
      const shape = dartShapeOf(Boolean(d.record), d.name ?? null);
      if (shape === 'record') return `(() { final ${v} = ${x}; return (${s.fields.map(([n, ft]) => `${n}: ${field(n, ft, d.named.find(([dn]) => dn === n)?.[1] ?? { name: 'dynamic', args: [] })}`).join(', ')}); })()`;
      if (shape === 'map') return `(() { final ${v} = ${x}; return <String, dynamic>{${s.fields.map(([n, ft]) => `${JSON.stringify(n)}: ${field(n, ft, { name: 'dynamic', args: [] })}`).join(', ')}}; })()`;
      const ft = (n) => ctx.fieldTypes(d.name, n); const made = (n, t) => field(n, t, ft(n)); const plan = ctx.ctor(d.name);
      // undefined: no plan is kept for this class (a builder's room, whose shapes take their fields in order). null: made empty, each field then set.
      if (plan === undefined) return `(() { final ${v} = ${x}; return ${ctx.pre(d.name)}.${d.name}(${s.fields.map(([n, t]) => made(n, t)).join(', ')}); })()`;
      const typeOf = (n) => s.fields.find(([fn]) => fn === n)[1]; const fill = dartCtorFill(d.name, plan ?? [], s.fields.map(([n]) => n));
      const args = fill.args.map((a) => (a.named ? `${a.name}: ` : '') + made(a.name, typeOf(a.name)));
      if (fill.refusal !== null) throw new Error(fill.refusal);
      // a field the constructor does not take is set after the class is made
      const rest = fill.rest.map((n) => `..${n} = ${made(n, typeOf(n))}`).join('');
      return `(() { final ${v} = ${x}; return ${ctx.pre(d.name)}.${d.name}(${args.join(', ')})${rest}; })()`; }
    default: throw new Error(`the type ${s.k} has no Dart form in this driver`);
  }
}
function encExpr(s, d, x, ctx) {
  if (s.k === 'union') { const at = optionalAlt(s.alts.map((a) => a.k)); if (at < 0) throw new Error('a union other than "T | none" has no Dart form in this driver yet'); const v = `u${ctx.n++}`; return `((${v}) => ${v} == null ? _none : ${encExpr(s.alts[at], { ...d, nullable: false }, v, ctx)})(${x})`; }
  const scalar = dartEncodeScalar(s.k, d?.name ?? null, x); if (scalar !== null) return scalar;
  switch (s.k) {
    case 'text': return TEXT_TO[textForm(d, ctx)](x);
    case 'list': { const it = d.args?.[0] ?? { name: 'dynamic', args: [] }; const v = `e${ctx.n++}`; return `{'t': 'list', 'v': [for (final ${v} in (${x})) ${encExpr(s.item, it, v, ctx)}]}`; }
    case 'map': { const vt = d.args?.[1] ?? { name: 'dynamic', args: [] }; const v = `m${ctx.n++}`; return `_encMap(${x}, (${v}) => ${encExpr(s.val, vt, v, ctx)})`; }
    case 'tuple': { if (!d.record) throw new Error(`a tuple is a Dart record, and the function declares ${tx(d)}`); const v = `t${ctx.n++}`; return `((${v}) => {'t': 'tuple', 'v': [${s.items.map((it, k) => encExpr(it, d.pos[k], `${v}.\$${k + 1}`, ctx)).join(', ')}]})(${x})`; }
    case 'record': { const v = `r${ctx.n++}`; const isMap = dartShapeOf(Boolean(d.record), d.name ?? null) === 'map';
      const dt = (n) => (d.record ? d.named.find(([dn]) => dn === n)?.[1] : isMap ? null : ctx.fieldTypes(d.name, n)) ?? { name: 'dynamic', args: [] };
      return `((${v}) => {'t': 'record', 'v': [${s.fields.map(([n, ft]) => `[${JSON.stringify(n)}, ${encExpr(ft, dt(n), isMap ? `${v}[${JSON.stringify(n)}]` : `${v}.${n}`, ctx)}]`).join(', ')}]})(${x})`; }
    default: throw new Error(`the type ${s.k} has no Dart form in this driver`);
  }
}

const RUNTIME = String.raw`
const _none = {'t': 'none'};
String _tag(dynamic x) => (x as Map)['t'] as String;
dynamic _field(dynamic r, String name) { for (final f in ((r as Map)['v'] as List)) { if (f[0] == name) return f[1]; } throw _Harness('the record handed over has no field ' + name); }
List _list(dynamic x) => (x as Map)['v'] as List;
String _text(dynamic x) => (x as Map)['v'] as String;
bool _bool(dynamic x) => (x as Map)['v'] as bool;
int _int(dynamic x) => int.parse((x as Map)['v'] as String);
double _f64(dynamic x) { final b = BigInt.parse((x as Map)['bits'] as String, radix: 16); final d = ByteData(8); d.setUint32(0, (b >> 32).toInt()); d.setUint32(4, (b & BigInt.from(0xffffffff)).toInt()); return d.getFloat64(0); }
Uint8List _bytes(dynamic x) => Uint8List.fromList(base64.decode(((x as Map)['v'] as String).substring(7)));
dynamic _json(dynamic x) { final m = x as Map; switch (m['t']) { case 'none': return null; case 'bool': return m['v']; case 'text': return m['v']; case 'f64': final f = _f64(x); return (f.isFinite && f == f.truncateToDouble() && f.abs() < 9007199254740992) ? f.toInt() : f; case 'list': return [for (final e in (m['v'] as List)) _json(e)]; case 'map': return <String, dynamic>{for (final e in (m['v'] as List)) _text(e[0]): _json(e[1])}; } throw _Harness('a json value of kind ' + m['t'].toString() + ' cannot be handed over'); }
bool _wellFormed(String s) { for (var i = 0; i < s.length; i++) { final c = s.codeUnitAt(i); if (c >= 0xD800 && c <= 0xDBFF) { if (i + 1 < s.length) { final d = s.codeUnitAt(i + 1); if (d >= 0xDC00 && d <= 0xDFFF) { i++; continue; } } return false; } if (c >= 0xDC00 && c <= 0xDFFF) return false; } return true; }
DateTime _date(dynamic x) { final d = DateTime.tryParse(_text(x)); if (d == null) throw _Harness('not a date and time: ' + _text(x)); return d; }
T _enum<T extends Enum>(List<T> values, dynamic x) { final n = _text(x); for (final v in values) { if (v.name == n) return v; } throw _Harness('there is no value named ' + n + ' in ' + T.toString()); }
Map<String, dynamic> _encText(dynamic x) { final s = x as String; if (!_wellFormed(s)) throw _Miss('it answered text that is not well-formed (a lone surrogate)'); return {'t': 'text', 'v': s, 'cu': 'utf8'}; }
Map<String, dynamic> _encF64(dynamic x) { var f = (x as num).toDouble(); final d = ByteData(8); d.setFloat64(0, f); var hi = d.getUint32(0), lo = d.getUint32(4); if (f.isNaN) { hi = 0x7ff80000; lo = 0; } return {'t': 'f64', 'v': f.toString(), 'bits': hi.toRadixString(16).padLeft(8, '0') + lo.toRadixString(16).padLeft(8, '0')}; }
Map<String, dynamic> _encBytes(dynamic x) => {'t': 'bytes', 'v': 'base64:' + base64.encode(x as List<int>)};
Map<String, dynamic> _encMap(dynamic x, Map<String, dynamic> Function(dynamic) each) { final m = x as Map; final keys = [for (final k in m.keys) k as String]..sort(); return {'t': 'map', 'v': [for (final k in keys) [_encText(k), each(m[k])]]}; }
Map<String, dynamic> _encJson(dynamic x) { if (x == null) return _none; if (x is bool) return {'t': 'bool', 'v': x}; if (x is num) return _encF64(x); if (x is String) return _encText(x); if (x is List) return {'t': 'list', 'v': [for (final e in x) _encJson(e)]}; if (x is Map) return _encMap(x, _encJson); throw _Miss('it answered a ' + x.runtimeType.toString() + ', which is not a json value'); }
class _Harness implements Exception { final String why; _Harness(this.why); }
class _Miss implements Exception { final String why; _Miss(this.why); }

Future<void> main(List<String> argv) async {
  final call = _calls[argv.isEmpty ? '' : argv[0]];
  if (call == null) { stderr.writeln('this program serves the functions it was written for, and is told which one to call'); exit(2); }
  await for (final line in stdin.transform(utf8.decoder).transform(const LineSplitter())) {
    if (line.trim().isEmpty) continue;
    Map<String, dynamic> out;
    try { final args = jsonDecode(line) as List; try { out = {'ok': await call(args)}; } on _Harness catch (h) { out = {'harness': h.why}; } on _Miss catch (m) { out = {'miss': m.why}; } on TypeError catch (e) { out = {'harness': 'a value was not of the type the function declares: ' + e.toString()}; } catch (e) { out = {'throw': e.toString()}; } }
    catch (e) { out = {'harness': 'the line is not a list of arguments'}; }
    stdout.writeln(jsonEncode(out)); await stdout.flush();
  }
}
`;

/** Every Dart function this project holds in one source file, with its recorded signature: the harness for a file serves them all. */
function heldIn(root, source) { const out = []; const units = join(root, '.rederive', 'units'); let names = []; try { names = readdirSync(units); } catch { /* nothing held yet */ }
  for (const u of names) { try { const l = JSON.parse(readFileSync(join(units, u, 'lock.json'), 'utf8')); if (l.source !== source) continue; out.push({ symbol: l.symbol ?? l.export, sig: JSON.parse(readFileSync(join(units, u, 'oracles', `${u}.json`), 'utf8')).sig }); } catch { /* not a lock, or not recorded yet */ } }
  return out; }

const DYN = { name: 'dynamic', args: [] };

/** A Dart file together with the files of its own package that it imports, as far as they go: where a class it names is declared.
 *  → { text (all of them, the file itself first), owner(cls) → the file that declares it, or null } */
function worldOf(file, pkg) { const seen = new Map(); const uris = new Map(); const queue = [file];
  // the other packages this one is built with from the same checkout (a path dependency: its root is written relative, not in the pub cache)
  const local = new Map(); try { const cfg = JSON.parse(readFileSync(join(pkg.dir, '.dart_tool', 'package_config.json'), 'utf8')); for (const p of cfg.packages ?? []) if (p.name !== pkg.name && !/^file:/.test(p.rootUri ?? '')) local.set(p.name, join(pkg.dir, '.dart_tool', p.rootUri, (p.packageUri ?? 'lib/').replace(/\/$/, ''))); } catch { /* not resolved yet: this package alone */ }
  local.set(pkg.name, join(pkg.dir, 'lib'));
  while (queue.length && seen.size < 300) { const f = queue.shift(); if (seen.has(f) || !existsSync(f)) continue; const src = readFileSync(f, 'utf8'); seen.set(f, src);
    for (const m of src.matchAll(/^\s*(?:import|export)\s+['"]([^'"]+)['"]/gm)) { const u = m[1]; const t = dartImportTarget(u); let to = null;
      if (t.kind === 'package') { if (local.has(t.pkg)) to = join(local.get(t.pkg), t.path); } else if (t.kind === 'relative') to = join(dirname(f), u);
      if (to) { queue.push(to); if (t.kind === 'package' && !uris.has(to)) uris.set(to, u); } } }
  const owners = new Map(); for (const [f, src] of seen) for (const m of src.replace(/\/\/[^\n]*/g, '').matchAll(/\b(?:class|enum)\s+([A-Za-z_$][\w$]*)/g)) if (!owners.has(m[1])) owners.set(m[1], f);
  return { text: [...seen.values()].join('\n'), owner: (cls) => owners.get(cls) ?? null, uri: (f) => uris.get(f) ?? null }; }
/** The SIR signature of the Dart function in a file, its classes found wherever its package declares them. */
export function dartSigAt(file, symbol, name) { return dartSig(readFileSync(file, 'utf8'), symbol, name, worldOf(file, packageOf(file)).text); }


/** The enums the types of a Dart function mention, wherever its package declares them: what a SIG that names them stands on.
 *  → [{ name, values, file }] */
export function dartEnumsAt(file, symbol) { const src = readFileSync(file, 'utf8'); const world = worldOf(file, packageOf(file)); const decl = dartDeclaration(src, symbol); const recv = receiverOf(decl, world.text);
  const table = dartTypeTable(world.text, [...(recv ? [recv] : []), ...decl.params.map((p) => p.type), decl.ret]);
  return Object.entries(table).filter(([, e]) => e.kind === 'enum').map(([name]) => ({ name, values: enumValues(world.text, name), file: world.owner(name) ?? file })); }

/** The type a field of a class is declared with, as dartAllFields reads it (its own and those of the classes it is built on); dynamic where the class cannot be read. */
function fieldTypesOf(src) { const cache = new Map(); return (cls, field) => { if (!cache.has(cls)) { let f = null; try { f = dartAllFields(src, cls); } catch { /* not plain data: its fields are taken as they come */ } cache.set(cls, new Map((f ?? []).map(([n, t]) => [n, dartType(t)]))); } return cache.get(cls).get(field) ?? DYN; }; }

/** The text of a harness: one entry for each function it serves. An entry says how the function is reached and what its parameters are. */
function harnessText({ title, imports, entries, ctx }) {
  const cases = entries.map(({ name, sig, params, ret, callee, isVoid }) => { const names = sig.args.map((_, i) => `a${i}`);
    const arity = dartArityRefusal(name, params.length, sig.args.length, false); if (arity !== null) throw new Error(arity);
    const decs = sig.args.map((a, i) => `      final ${names[i]} = ${decExpr(a.type, params[i].type, `args[${i}]`, ctx)};`);
    const result = isVoid ? '_none' : encExpr(sig.result, ret, 'result', ctx);
    return `  ${JSON.stringify(name)}: (List args) async {\n      if (args.length != ${sig.args.length}) throw _Harness('${sig.args.length} argument(s) are expected and ' + args.length.toString() + ' were handed over');\n${decs.join('\n')}\n      ${isVoid ? '' : 'final result = '}await Future.sync(() => ${callee(names)});\n      return {'result': ${result}, 'posts': [${sig.args.map((a, i) => encExpr(a.type, params[i].type, names[i], ctx)).join(', ')}]};\n    },`; });
  return `// ${title} Do not edit.\n// ignore_for_file: type=lint\nimport 'dart:async';\nimport 'dart:convert';\nimport 'dart:io';\nimport 'dart:typed_data';\n${imports.join('\n')}\n\nfinal Map<String, Future<Map<String, dynamic>> Function(List)> _calls = {\n${cases.join('\n')}\n};\n${RUNTIME}`;
}
const put = (file, text) => { let old = null; try { old = readFileSync(file, 'utf8'); } catch { /* not there yet */ } if (old !== text) writeFileSync(file, text); };

/** How one held function of the project is reached from a harness: its parameters (a method's receiver first) and the call. */
function heldEntry(src, sym, sigText, world = src) { const sig = parseSig(sigText); const decl = dartDeclaration(src, sym); const recv = receiverOf(decl, world); const fn = sym.split('.').pop();
  const params = [...(recv ? [{ type: recv, name: 'self' }] : []), ...decl.params];
  const arity = dartArityRefusal(sym, params.length, sig.args.length, Boolean(recv)); if (arity !== null) throw new Error(arity);
  const callee = (names) => dartCallExpression({ fn, className: decl.className || null, isStatic: Boolean(decl.isStatic), isGetter: Boolean(decl.isGetter), self: Boolean(recv), params: decl.params.map((p) => ({ name: p.name, named: Boolean(p.named) })), names });
  return { name: sym, sig, params, ret: decl.ret, callee, isVoid: decl.ret.name === 'void', decl }; }

/** Write the harness for one Dart source file. → { file, cwd } */
export function writeHarness(root, source, symbol, sigText) {
  const file = join(root, source); if (!existsSync(file)) throw new Error(`${source} is gone`); const src = readFileSync(file, 'utf8'); const pkg = packageOf(file);
  const refusal = dartHoldRefusal(source, src, symbol); if (refusal !== null) throw new Error(refusal);
  const rel = relative(pkg.dir, file).split(sep).join('/'); const dir = join(pkg.dir, '.rederive', 'harness'); mkdirSync(dir, { recursive: true });
  const out = join(dir, `${rel.replace(/[^A-Za-z0-9]+/g, '_')}_harness.dart`); const uri = dartHarnessUri(pkg.name, rel, relative(dir, file).split(sep).join('/'));
  const all = new Map(heldIn(root, source).map((h) => [h.symbol, h.sig])); all.set(symbol, sigText ?? all.get(symbol)); if (!all.get(symbol)) throw new Error(`${symbol} has no recorded signature to call it by`);
  // a class the function names may be declared in another file of the package: that file is imported too, under a name of its own
  const world = worldOf(file, pkg); const libs = new Map(); const uriOf = (f) => { if (relative(pkg.dir, f).startsWith('..') && world.uri(f)) return world.uri(f); return dartHarnessUri(pkg.name, relative(pkg.dir, f).split(sep).join('/'), relative(dir, f).split(sep).join('/')); };
  const pre = (cls) => { const f = world.owner(cls); if (!f || f === file) return 'target'; if (!libs.has(f)) libs.set(f, `l${libs.size}`); return libs.get(f); };
  const ctx = { n: 0, prefix: pre, pre, ctor: (cls) => ctorPlan(world.text, cls), fieldTypes: fieldTypesOf(world.text), isEnum: (n) => Boolean(enumValues(world.text, n)) };
  const entries = [...all.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([sym, st]) => heldEntry(src, sym, st, world.text));
  const body = harnessText({ title: `Generated by rdv to hold the functions of ${rel}.`, imports: ['/*LIBS*/'], entries, ctx });
  put(out, body.replace('/*LIBS*/', [`import '${uri}' as target;`, ...[...libs].map(([f, p]) => `import '${uriOf(f)}' as ${p};`)].join('\n')));
  return { file: out, cwd: pkg.dir };
}

// ---- A CLEAN ROOM FOR A DART BUILDER. A builder is handed the contract and writes one Dart file. It is not shown the project's code,
// so it cannot be handed the project's classes either: a class may carry the very method that is being rebuilt. The classes the
// function takes and answers are written out again for the room, as data and nothing else (types.dart): the fields the SIG names,
// with the Dart types the project declares for them, and a constructor that takes them in order. The function a builder writes is
// always a top-level one; a method of the project takes its receiver as its first argument there.
function roomShape(root, lock, sigText) {
  const src = readFileSync(join(root, lock.source), 'utf8'); const symbol = lock.symbol ?? lock.export; const world = worldOf(join(root, lock.source), packageOf(join(root, lock.source))).text; const held = heldEntry(src, symbol, sigText, world); const sig = held.sig; const ft = fieldTypesOf(world); const enums = new Map();
  const classes = new Map(); const walk = (s, d) => { if (!s || !d) return; if (s.k === 'text' && !d.record && enumValues(world, d.name)) { enums.set(d.name, enumValues(world, d.name)); return; } if (s.k === 'union') { for (const a of s.alts) if (a.k !== 'none') walk(a, { ...d, nullable: false }); return; }
    if (s.k === 'list') return walk(s.item, d.args?.[0]); if (s.k === 'map') return walk(s.val, d.args?.[1]); if (s.k === 'tuple') return s.items.forEach((it, k) => walk(it, d.pos?.[k]));
    if (s.k === 'record') { if (d.record) return s.fields.forEach(([n, t]) => walk(t, d.named.find(([dn]) => dn === n)?.[1])); if (CORE.has(d.name)) return;
      if (!classes.has(d.name)) { classes.set(d.name, s.fields.map(([n]) => [n, ft(d.name, n)])); s.fields.forEach(([n, t]) => walk(t, ft(d.name, n))); } } };
  sig.args.forEach((a, i) => walk(a.type, held.params[i].type)); if (!held.isVoid) walk(sig.result, held.ret);
  const types = dartTypesFile([...classes.entries()].map(([name, fields]) => ({ name, fields: fields.map(([n, t]) => ({ type: tx(t, ''), name: n })) })), [...enums].map(([n, vs]) => ({ name: n, values: vs })));
  const name = lock.export.split('.').pop(); const params = sig.args.map((a, i) => ({ type: held.params[i].type, name: dartParamName(a.name ?? null, i) }));
  const signature = dartRoomSignature(held.isVoid ? null : tx(held.ret, ''), name, params.map((p) => ({ type: tx(p.type, ''), name: p.name })));
  return { sig, params, ret: held.ret, isVoid: held.isVoid, name, signature, types, fieldTypes: ft, isEnum: (n) => enums.has(n) }; }

/** What rdv build puts in a Dart builder's room and brief. → { signature, types (text or null), lines } */
export function dartRoom(root, lock, sigText) { const r = roomShape(root, lock, sigText);
  return { signature: r.signature, types: r.types, lines: dartRoomLines(r.signature, Boolean(r.types)) }; }

/** A builder's file as something to call: a harness is written beside it, in its room, and kept running. */
export function dartRoomFunction(root, lock, sigText, emitPath) {
  const r = roomShape(root, lock, sigText); const room = dirname(emitPath); const out = join(room, 'harness.dart');
  const ctx = { n: 0, prefix: 'types', pre: () => 'types', ctor: () => undefined, fieldTypes: r.fieldTypes, isEnum: r.isEnum };
  put(out, harnessText({ title: 'Generated by rdv to grade what a builder wrote.', imports: [`import '${basename(emitPath)}' as target;`, ...(r.types ? [`import 'types.dart' as types;`] : [])],
    entries: [{ name: r.name, sig: r.sig, params: r.params, ret: r.ret, isVoid: r.isVoid, callee: (names) => `target.${r.name}(${names.join(', ')})` }], ctx }));
  if (r.types) put(join(room, 'types.dart'), r.types);
  return callable({ file: out, cwd: room }, r.name, r.sig, `${relative(root, emitPath)}`);
}

const running = new Map();   // one kept program for each (harness, function), for the life of this rdv

/** What the harness sent back for an argument, written into the caller's own value. */
function writeBack(mine, theirs) {
  if (mine instanceof Uint8Array && theirs instanceof Uint8Array) { if (mine.length === theirs.length) mine.set(theirs); return; }
  if (Array.isArray(mine) && Array.isArray(theirs)) { mine.length = 0; for (const x of theirs) mine.push(x); return; }
  if (mine && theirs && typeof mine === 'object' && typeof theirs === 'object' && !Array.isArray(mine) && !Array.isArray(theirs)) { for (const k of Object.keys(mine)) if (!(k in theirs)) delete mine[k]; for (const k of Object.keys(theirs)) { if (mine[k] && typeof mine[k] === 'object' && theirs[k] && typeof theirs[k] === 'object' && Array.isArray(mine[k]) === Array.isArray(theirs[k]) && (mine[k] instanceof Uint8Array) === (theirs[k] instanceof Uint8Array)) writeBack(mine[k], theirs[k]); else mine[k] = theirs[k]; } }
}

const textOrNone = (x) => (typeof x === 'string' ? x : null);
/** A harness and a function name as something to call. */
function callable(h, symbol, sig, what) {
  const key = `${h.file}\n${symbol}\n${readFileSync(h.file, 'utf8').length}\n${existsSync(join(dirname(h.file), 'emit.dart')) ? readFileSync(join(dirname(h.file), 'emit.dart'), 'utf8') : ''}`;
  let proc = running.get(key); if (!proc) { proc = syncProcess({ cmd: dart(), args: ['run', relative(h.cwd, h.file), symbol], cwd: h.cwd }); running.set(key, proc); }
  const once = (line) => { let v; try { v = JSON.parse(proc.call(line)); } catch { v = { __stopped: 'it wrote a line that is not an answer' }; } return v; };
  return (...args) => {
    let line; try { line = JSON.stringify(sig.args.map((a, i) => encode(args[i], a.type))); } catch (e) { throw Object.assign(new Error(`this input is not a value of the types ${symbol} takes: ${e.message}`), { harness: true }); }
    // a program that does not compile is found out once, and every later call is told the same without compiling it again
    if (proc.broken) throw Object.assign(new Error(proc.broken), { refuse: true });
    // the Dart VM leaves with 254 when what it was given does not compile; a program that had stopped for another reason is started again, once
    let v = once(line); if (v.__stopped && !dartStopVerdict(String(v.__stopped), what).refuse) v = once(line);
    if (v.__stopped) { const stop = dartStopVerdict(String(v.__stopped), what); if (stop.refuse) { proc.broken = stop.message; throw Object.assign(new Error(proc.broken), { refuse: true }); } throw new Error(stop.message); }
    const bad = dartAnswerError(textOrNone(v.throw), textOrNone(v.miss), textOrNone(v.harness));
    if (bad !== null) throw bad.harness ? Object.assign(new Error(bad.message), { harness: true }) : new Error(bad.message);
    for (let i = 0; i < args.length; i++) { const p = v.ok?.posts?.[i]; if (p && args[i] !== null && typeof args[i] === 'object') { try { writeBack(args[i], decode(p)); } catch { /* an argument this cannot read back is left as it was handed over */ } } }
    return decode(v.ok.result);
  };
}

/** The held Dart function as something to call. */
export function dartFunction(root, lock, sigText) {
  const symbol = lock.symbol ?? lock.export; return callable(writeHarness(root, lock.source, symbol, sigText), symbol, parseSig(sigText), lock.source);
}
