// What stands between the curly brackets of a Dart class, mixin, extension or enum, and, for an extension, the type it is on as
// written. null when the text declares none of that name. The text has its comments and annotations already taken out.
export function dartContainerBody(text, name) {
  const m = text.match(new RegExp(`\\b(?:class|mixin|extension|enum)\\s+${name}\\b([^{]*)\\{`)); if (!m) return null;
  const on = /^extension\b/.test(m[0]) ? m[1].match(/\bon\s+(\S[\s\S]*)$/) : null;
  const start = m.index + m[0].length; let depth = 1, j = start; while (j < text.length && depth) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; }
  return { body: text.slice(start, depth === 0 ? j - 1 : j), on: on ? on[1].trim() : null };
}
