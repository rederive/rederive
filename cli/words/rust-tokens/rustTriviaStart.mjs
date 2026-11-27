// What there is to skip at the start of a piece of Rust source: white space, a line comment, a block comment, or nothing.
export function rustTriviaStart(head) {
  if (/^[ \t\r\n]/.test(head)) return 'space';
  if (head.startsWith('//')) return 'lineComment';
  if (head.startsWith('/*')) return 'blockComment';
  return 'none';
}
