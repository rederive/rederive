// How a list with holes is written out for a person: its filled places in order, with each run of empty places counted.
export function dispSparse(entries, length) {
  const parts = [];
  let prev = 0;
  for (const e of entries) {
    if (e.index > prev) parts.push(`<${e.index - prev} empty>`);
    parts.push(e.shown);
    prev = e.index + 1;
  }
  if (length > prev) parts.push(`<${length - prev} empty>`);
  return `[${parts.join(', ')}]`;
}
