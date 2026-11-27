// The Dart expression a harness uses to read one handed-over value of a simple SIR type, or none for a type that is not simple.
export function dartDecodeScalar(kind, dartName, x) {
  if (kind === 'i64' || kind === 'u64') return dartName === 'Duration' ? `Duration(microseconds: _int(${x}))` : `_int(${x})`;
  const form = new Map([['bool', `_bool(${x})`], ['f64', `_f64(${x})`], ['bytes', `_bytes(${x})`], ['none', 'null'], ['json', `_json(${x})`]]).get(kind);
  return form ?? null;
}
