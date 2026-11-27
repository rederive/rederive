// The first line a pull request changed inside a span of lines: where the review may put a note, since GitHub takes notes only on changed lines.
export function firstChangedLine(start, end, changed) {
  let best = null;
  for (const n of changed) if (n >= start && n <= end && (best === null || n < best)) best = n;
  return best;
}
