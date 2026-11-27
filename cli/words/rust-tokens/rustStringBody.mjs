// A Rust string literal at the start of a text: what stands between its quotes, escapes as written, and how many characters it takes; none when it never closes.
export function rustStringBody(rest) {
  let j = rest[0] === 'b' ? 2 : 1;
  const start = j;
  while (j < rest.length && rest[j] !== '"') j += rest[j] === '\\' ? 2 : 1;
  if (j >= rest.length) return null;
  return { body: rest.slice(start, j), length: j + 1 };
}
