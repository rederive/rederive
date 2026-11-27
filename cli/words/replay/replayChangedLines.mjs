// The lines of a differential audit's report for a word that changed on hidden cases. The coarse form names the cases by id
// only and shows no call and no answer; the full form shows the first five cases with what the word answered before and now.
export function replayChangedLines(f) {
  const first = `  CHANGED  ${f.head}${f.differ.length} of ${f.ran} hidden cases${f.coarse ? `   [${f.differ.slice(0, 12).map((d) => d.id).join(' ')}${f.differ.length > 12 ? ' …' : ''}]` : ''}`;
  if (f.coarse) return [first];
  const shown = f.differ.slice(0, 5).map((d) => `      ${d.call}\n          before  ${d.was}\n          now     ${d.now}`);
  return f.differ.length > 5 ? [first, ...shown, `      …and ${f.differ.length - 5} more (--json has them all)`] : [first, ...shown];
}
