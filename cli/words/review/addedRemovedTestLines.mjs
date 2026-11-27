// The review's lines for tests a pull request added and tests it removed.
export function addedRemovedTestLines(added, removed) {
  const set = (hidden) => (hidden ? 'hidden' : 'visible');
  return [...added.map((x) => `- New ${set(x.hidden)} test \`${x.name}\`: ${x.input} → ${x.to}`),
    ...removed.map((x) => `- Removed ${set(x.hidden)} test \`${x.name}\`: ${x.input} → ${x.to}`)];
}
