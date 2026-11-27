// The name a Dart builder's function gives one parameter: the SIG's own name when it is a Dart identifier, otherwise a and its place.
export function dartParamName(name, i) {
  return /^[A-Za-z_$][\w$]*$/.test(name ?? '') ? name : `a${i}`;
}
