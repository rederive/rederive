// The names in a Dart type that have to be looked up before it can be said in SIR: every class or enum it mentions that is
// not one of Dart's own. In the order first met, each once. The type is a tree as dartType answers it.
const OWN = new Set(['String', 'DateTime', 'Uri', 'Duration', 'int', 'double', 'num', 'bool', 'Uint8List', 'dynamic', 'Object', 'void', 'Set', 'Future', 'FutureOr', 'Stream', 'Function', 'Null', 'Never', 'Symbol', 'Type', 'Record']);
export function dartTypeNames(type) {
  const out = [];
  const walk = (t) => {
    if (t.record) { for (const p of t.pos) walk(p); for (const [, ft] of t.named) walk(ft); return; }
    if (OWN.has(t.name)) return;
    // a list is its items and a map is its values: the key of a map is not looked up
    if (t.name === 'List' || t.name === 'Iterable') { if (t.args.length) walk(t.args[0]); return; }
    if (t.name === 'Map') { if (t.args.length > 1) walk(t.args[1]); return; }
    if (!out.includes(t.name)) out.push(t.name);
  };
  walk(type); return out;
}
