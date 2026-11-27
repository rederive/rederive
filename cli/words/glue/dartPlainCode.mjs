// Dart source with its comments and its string literals blanked, every character of them replaced by a space and every line feed
// kept: what is left is code alone, at the same places and on the same lines. So that a keyword in a comment, or a question
// mark in a message, is never counted as a decision.
const WORD = /[A-Za-z0-9_$]/;
export function dartPlainCode(src) {
  const out = src.split(''); const blank = (a, b) => { for (let k = a; k < b && k < out.length; k++) if (out[k] !== '\n') out[k] = ' '; };
  // a string that begins at i (its opening quote): answers the place just after it
  const string = (i) => { const q = src[i]; const raw = src[i - 1] === 'r' && !(i >= 2 && WORD.test(src[i - 2])); const triple = src[i + 1] === q && src[i + 2] === q;
    let j = i + (triple ? 3 : 1);
    while (j < src.length) {
      if (triple ? src.startsWith(q + q + q, j) : src[j] === q) return j + (triple ? 3 : 1);
      if (!triple && src[j] === '\n') return j;
      if (!raw && src[j] === '\\') { j += 2; continue; }
      if (!raw && src[j] === '$' && src[j + 1] === '{') { let depth = 1; j += 2;
        while (j < src.length && depth > 0) { if (src[j] === '\'' || src[j] === '"') { j = string(j); continue; } if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
        continue; }
      j++; }
    return src.length; };
  let i = 0;
  while (i < src.length) {
    if (src[i] === '/' && src[i + 1] === '/') { let j = i; while (j < src.length && src[j] !== '\n') j++; blank(i, j); i = j; continue; }
    if (src[i] === '/' && src[i + 1] === '*') { let depth = 1, j = i + 2; while (j < src.length && depth > 0) { if (src[j] === '/' && src[j + 1] === '*') { depth++; j += 2; } else if (src[j] === '*' && src[j + 1] === '/') { depth--; j += 2; } else j++; } blank(i, j); i = j; continue; }
    if (src[i] === '\'' || src[i] === '"') { const j = string(i); blank(i, j); i = j; continue; }
    i++; }
  return out.join('');
}
