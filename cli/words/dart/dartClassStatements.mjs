// The statements a Dart class holds directly: what stands between its curly brackets, with every body taken out, cut at
// semicolons. null when the text declares no such class. A curly bracket inside round brackets is a list of named parameters,
// not a body, and stays in its statement.
export function dartClassStatements(text, cls) {
  const m = text.match(new RegExp(`\\bclass\\s+${cls}\\b[^{]*\\{`)); if (!m) return null;
  let i = m.index + m[0].length, depth = 1, par = 0, flat = ''; for (; i < text.length && depth; i++) { const ch = text[i]; if (ch === '(') par++; else if (ch === ')') par--;
    if (par === 0 && ch === '{') { depth++; if (depth === 2) flat += ';'; continue; } if (par === 0 && ch === '}') { depth--; continue; } if (depth === 1) flat += ch; }
  return flat.split(';').map((x) => x.trim()).filter(Boolean);
}
