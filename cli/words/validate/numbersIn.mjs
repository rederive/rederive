// The numbers written in a text, as they are written, in order. What contract debt counts to tell a table of values in prose.
export function numbersIn(t) {
  return t.match(/-?\d+(?:\.\d+)?/g) ?? [];
}
