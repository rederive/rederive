// The token a bare Rust word is: the words true and false are booleans, every other word is an identifier.
export function rustWordToken(w) {
  if (w === 'true' || w === 'false') return { t: 'bool', v: w === 'true' };
  return { t: 'id', v: w };
}
