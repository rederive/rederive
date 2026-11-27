// Why a Dart function cannot be held where it stands, or none when it can: its file imports Flutter, or its name is private.
export function dartHoldRefusal(source, src, symbol) {
  if (/^\s*import\s+['"](package:flutter\/|dart:ui)/m.test(src)) return `${source} imports Flutter, and a held word is run on the Dart VM, where Flutter does not exist. Move the logic into a file that imports no Flutter, and hold it there`;
  if (symbol.split('.').some((p) => p.startsWith('_'))) return `${symbol} is private to its library (its name starts with _), so nothing outside can call it. Give it a public name to hold it`;
  return null;
}
