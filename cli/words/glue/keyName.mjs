// The name a key of a syntax tree is written with: an identifier's name, a literal's value as text, or null for anything else.
export function keyName(k) {
  return k?.type === 'Identifier' ? k.name : k?.type === 'Literal' ? String(k.value) : null;
}
