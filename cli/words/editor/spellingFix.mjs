// The editor's quick fix for two legacy spellings: a directive written with a colon, and a comment line.
export function spellingFix(code, line, text) {
  if (code === 'E_LEGACY_COLON' || code === 'W_LEGACY_COLON') {
    const m = text.match(/^([A-Z][A-Z0-9-]*):/);
    return m ? { title: `Write ${m[1]} without the colon`, range: { start: { line, character: m[1].length }, end: { line, character: m[1].length + 1 } }, newText: '' } : null;
  }
  if (code === 'E_COMMENT' && /^#/.test(text)) return { title: 'Turn the comment into a NOTE', range: { start: { line, character: 0 }, end: { line, character: text.length } }, newText: 'NOTE ' + text.replace(/^#+[ \t]*/, '') };
  return null;
}
