// A getter of a given name in a piece of Dart: a type, the word get, the name, and no brackets. Its type as written and
// whether it is marked static, or null when there is none. The text has its comments and annotations already taken out.
export function dartGetterOf(body, fn) {
  const g = body.match(new RegExp(`(?:^|[;}\\n])[^\\S\\n]*((?:static\\s+)*)([^;{}=\\s][^;{}=\\n]*?)\\s+get\\s+${fn}\\b`)); if (!g) return null;
  return { isStatic: /\bstatic\b/.test(g[1]), ret: g[2].trim() };
}
