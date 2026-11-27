// The parameters of a Dart class's own constructor, the one with no name of its own: what stands between its round brackets,
// or null when the statement is not that constructor. A factory, and a constructor with a name (Point.origin), are not it.
export function dartCtorOf(cls, st) {
  const m = st.match(new RegExp(`^(?:const\\s+)?${cls}\\s*\\(`)); if (!m) return null;
  let i = m[0].length, depth = 1; const start = i;
  while (i < st.length && depth) { const ch = st[i]; if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; i++; }
  return depth ? null : st.slice(start, i - 1);
}
