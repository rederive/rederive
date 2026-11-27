// A Dart type said in SIR (defs/dart.def.sir, DART_TYPES): String is text, int is i64, double and num are f64, bool is bool,
// Uint8List is bytes, List<T> is list[T], Map<String, T> is map[text, T], T? is "T | none", a Dart record is a tuple or a
// record, an enum is said by its own name (a TYPE the project's definitions declare as enum[…]), a class is a record of the fields it declares, dynamic is json. The type is a tree as dartType
// answers it; the table says, for each class or enum the type mentions, what it is (dartTypeTable).
const DYN = { name: 'dynamic', args: [] };
export function dartSirOf(type, table) {
  // a tree that is not a type is refused before anything is said of it: a type that cannot be read says nothing in SIR
  const isList = Array.isArray; const isMap = (x) => x !== null && typeof x === 'object' && !isList(x);
  // a map whose record is there and is neither true nor false is neither kind of type: a malformed tree is rejected, not read one way here and another there
  const wellMade = (t) => isMap(t) && (Object.hasOwn(t, 'record') && t.record !== true && t.record !== false ? false : t.record === true
    ? isList(t.pos) && isList(t.named) && t.pos.every(wellMade) && t.named.every((p) => isList(p) && p.length === 2 && typeof p[0] === 'string' && wellMade(p[1]))
    : typeof t.name === 'string' && isList(t.args) && t.args.every(wellMade));
  const NOT_A_TYPE = 'this is not a Dart type as dart_type answers it, so it cannot be said in SIR';
  if (!wellMade(type)) throw new Error(NOT_A_TYPE);
  if (!isMap(table)) throw new Error('the table of classes and enums is not a map');
  const of = (t, seen) => { let s;
    if (t.record) { if (t.pos.length && t.named.length) throw new Error('a Dart record with both positional and named fields has no SIR type yet'); s = t.named.length ? `record[${t.named.map(([n, ft]) => `${n}: ${of(ft, seen)}`).join(', ')}]` : `tuple[${t.pos.map((x) => of(x, seen)).join(', ')}]`; }
    else switch (t.name) {
      case 'String': case 'DateTime': case 'Uri': s = 'text'; break; case 'Duration': case 'int': s = 'i64'; break; case 'double': case 'num': s = 'f64'; break; case 'bool': s = 'bool'; break; case 'Uint8List': s = 'bytes'; break; case 'dynamic': case 'Object': s = 'json'; break;
      case 'List': case 'Iterable': s = `list[${of(t.args[0] ?? DYN, seen)}]`; break;
      case 'Map': { if (t.args.length && t.args[0].name !== 'String') throw new Error(`a Map keyed by ${t.args[0].record ? 'a record' : t.args[0].name} has no SIR type: maps here are keyed by String`); s = `map[text, ${of(t.args[1] ?? DYN, seen)}]`; break; }
      case 'void': s = 'none'; break;
      // Dart's own types that are not data to hand over, or that SIR has no word for: said plainly, and not looked up as a class
      case 'Set': case 'Future': case 'FutureOr': case 'Stream': case 'Function': case 'Null': case 'Never': case 'Symbol': case 'Type': case 'Record':
        throw new Error(`the Dart type ${t.name} has no SIR type here${t.name === 'Set' ? ': hand over a List' : ''}`);
      default: { const held = Object.hasOwn(table, t.name) ? table[t.name] : null; const e = isMap(held) ? held : { kind: 'missing' };   // what is not a map says nothing about the name
        if (e.kind === 'enum') { s = t.name; break; }   // an enum is named: its values are declared once, in the project's definitions
        if (seen.includes(t.name)) throw new Error(`the class ${t.name} contains itself, which a record cannot`);
        if (e.kind === 'refused') throw new Error(typeof e.why === 'string' ? e.why : `the class ${t.name} cannot be read as plain data`);
        if (e.kind !== 'class') throw new Error(`the type ${t.name} is not declared in this file or in a file of this package that it imports, so its fields cannot be read. Write the SIG yourself (--sig), naming them`);
        // the fields of a class are checked when the class is reached, as the type itself was at the start
        if (!isList(e.fields) || !e.fields.every((p) => isList(p) && p.length === 2 && typeof p[0] === 'string' && wellMade(p[1]))) throw new Error(NOT_A_TYPE);
        if (!e.fields.length) throw new Error(`the class ${t.name} declares no fields`);
        s = `record[${e.fields.map(([n, ft]) => `${n}: ${of(ft, [...seen, t.name])}`).join(', ')}]`; }
    }
    return t.nullable === true && s !== 'json' && s !== 'none' ? `${s} | none` : s; };
  return of(type, []);
}
