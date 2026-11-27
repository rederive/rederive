// A Rust raw string at the start of a text: what it holds and how many characters it takes, or none when it never closes.
export function rustRawString(rest) {
  const open = /^b?r(#*)"/.exec(rest.slice(0, 32));
  const start = open[0].length, close = '"' + open[1];
  const end = rest.indexOf(close, start);
  return end < 0 ? null : { value: rest.slice(start, end), length: end + close.length };
}
