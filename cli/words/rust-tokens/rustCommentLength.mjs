// How many characters a Rust comment at the start of a text takes. A line comment stops before the line end; block comments nest.
export function rustCommentLength(rest) {
  if (rest.startsWith('//')) { const e = rest.indexOf('\n'); return e < 0 ? rest.length : e; }
  let depth = 1, j = 2;
  while (j < rest.length && depth) {
    if (rest.startsWith('/*', j)) { depth++; j += 2; } else if (rest.startsWith('*/', j)) { depth--; j += 2; } else j++;
  }
  return j;
}
