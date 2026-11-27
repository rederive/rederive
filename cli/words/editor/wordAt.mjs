// The word under the cursor in a line, for the editor: a run of letters, digits, underscores and hyphens that the cursor touches.
export function wordAt(line, ch) {
  for (const m of line.matchAll(/[A-Za-z0-9_][A-Za-z0-9_\-]*/g)) if (ch >= m.index && ch <= m.index + m[0].length) return { word: m[0], start: m.index, end: m.index + m[0].length };
  return null;
}
