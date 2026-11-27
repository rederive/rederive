// The Dart expression a harness uses to write back one value of a simple SIR type, or none for a type that is not simple.
export function dartEncodeScalar(kind, dartName, x) {
  if (kind === 'i64' || kind === 'u64') return dartName === 'Duration' ? `{'t': '${kind}', 'v': ((${x}) as Duration).inMicroseconds.toString()}` : `{'t': '${kind}', 'v': ((${x}) as int).toString()}`;
  const form = new Map([['bool', `{'t': 'bool', 'v': (${x}) as bool}`], ['f64', `_encF64(${x})`], ['bytes', `_encBytes(${x})`], ['none', '_none'], ['json', `_encJson(${x})`]]).get(kind);
  return form ?? null;
}
