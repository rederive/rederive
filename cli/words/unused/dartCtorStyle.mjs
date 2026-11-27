// How a Dart class is made from its fields, read from its own constructor: by name, by position, or (no constructor that
// takes anything) made empty and each field then set.
function classBody(src, cls) { const m = src.match(new RegExp(`\\bclass\\s+${cls}\\b[^{]*\\{`)); if (!m) return ''; let i = m.index + m[0].length, depth = 1; const start = i; for (; i < src.length && depth; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; } return src.slice(start, i - 1); }
export function dartCtorStyle(world, cls) { const src = classBody(world, cls); const m = src.match(new RegExp(`(?:^|[;}\\n])\\s*(?:const\\s+)?${cls}\\s*\\(([^)]*)\\)\\s*[:;{]`)); if (!m || !m[1].trim()) return 'assign';   // no constructor that takes anything: made empty, then each field is set
  return /\{/.test(m[1]) ? 'named' : 'positional'; }
