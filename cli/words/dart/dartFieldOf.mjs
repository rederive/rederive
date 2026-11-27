// What one statement of a Dart class declares, when it declares a field: [name, type as written]. null when it is something
// else (a method, a constructor, a getter, something static). A field the class keeps to itself, or one that holds a function,
// means the class is not plain data, and throws saying which.
export function dartFieldOf(cls, st) {
  if (/^static\b|\bget\b|\bset\b|=>|\boperator\b|^factory\b/.test(st)) return null; const head = st.split('=')[0].trim();
  const bare = head.replace(/^((final|late|const|covariant|var)\s+)+/, '');
  // a name directly followed by an opening round bracket is a method or a constructor, not a field. The word Function is not such a
  // name (void Function() onDone is a field), and a bracket that follows no name opens a record type ((int, String) pair is a field).
  for (const c of bare.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) if (c[1] !== 'Function') return null;
  const f = bare.match(/^([\s\S]+?)\s+([A-Za-z_$][\w$]*)$/) ?? (/^[A-Za-z_$][\w$]*$/.test(bare) ? [bare, 'dynamic', bare] : null); if (!f) return null;
  // a field that holds a function is not plain data, wherever in its type the function stands (List<void Function()> hooks)
  if (/\bFunction\b/.test(f[1])) throw new Error(f[2].startsWith('_') ? `the class ${cls} keeps something of its own (${f[2]}) that nothing outside it can set or read, so what its methods answer depends on more than what they are handed. Hold the part that decides as a function of plain data` : `the class ${cls} has a member this cannot read as plain data (a function, ${f[2]})`);
  if (f[2].startsWith('_')) throw new Error(`the class ${cls} keeps something of its own (${f[2]}) that nothing outside it can set or read, so what its methods answer depends on more than what they are handed. Hold the part that decides as a function of plain data`);
  return [f[2], f[1].replace(/\s+/g, ' ').trim()];
}
