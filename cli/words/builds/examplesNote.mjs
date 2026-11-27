// The last line of the examples a builder is shown when some recorded answers are left out: how many, and that the judge sees them; none when all are shown.
export function examplesNote(shown, total) {
  if (shown >= total) return null;
  return `(${total - shown} more recorded answers are visible to the judge and are not shown here. Follow the rules.)`;
}
