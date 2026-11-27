// The editor's quick fix for a directive written under its legacy name: write the name v0.5 uses.
export function legacyNameFix(code, line, text, names) {
  if (code !== 'W_LEGACY_DIRECTIVE') return null;
  const m = text.match(/^[A-Z][A-Z0-9-]*/);
  if (!m || !names[m[0]] || m[0] === 'SIR') return null;
  return { title: `Write ${names[m[0]]}`, range: { start: { line, character: 0 }, end: { line, character: m[0].length } }, newText: names[m[0]] };
}
