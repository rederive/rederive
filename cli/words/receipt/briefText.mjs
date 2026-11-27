// A text shortened for one line of a report: a text longer than the limit is cut to one character fewer than the limit and
// ends in an ellipsis, so it is exactly the limit long. Characters are whole characters, never half of one.
export function briefText(t, n) {
  const cp = Array.from(t);
  return cp.length > n ? cp.slice(0, n - 1).join('') + '…' : t;
}
