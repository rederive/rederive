// What the review of a pull request does once it is made, when it runs as a GitHub action, in order.
export function reviewRunSteps(f) {
  const told = [...(f.findings > 0 ? ['annotate'] : []), ...(f.summaryPath ? ['summary'] : [])];
  if (!f.comment) return [...told, 'exit'];
  return [...told, 'comment', 'clearNotes', ...(f.notes && f.inline > 0 ? ['postNotes'] : []), 'say', 'exit'];
}
