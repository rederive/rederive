// Dart source with its comments taken out: a line comment (two slashes to the end of the line) and a block comment (slash
// star to the next star slash) each leave one space behind. Quotes are given no meaning.
export function dartNoComments(src) { return src.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ' '); }
