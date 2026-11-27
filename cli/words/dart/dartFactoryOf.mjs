// A Dart class whose fields are written in a factory constructor that hands on to another class (the way freezed writes a
// data class: const factory User({required String name}) = _User): what stands between that constructor's round brackets,
// or null when the statement is not one. A factory with a name of its own (User.fromJson) or a body is not one.
export function dartFactoryOf(cls, st) {
  const m = st.match(new RegExp(`^(?:const\\s+)?factory\\s+${cls}\\s*\\(`)); if (!m) return null;
  let i = m[0].length, depth = 1; const start = i;
  while (i < st.length && depth) { const ch = st[i]; if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; i++; }
  if (depth) return null;
  // it must hand on to another class: an equals sign and that class's name, perhaps with type arguments, and nothing after
  if (!/^=\s*[A-Za-z_$][\w$.]*(?:\s*<[^;]*>)?$/.test(st.slice(i).trim())) return null;
  return st.slice(start, i - 1);
}
