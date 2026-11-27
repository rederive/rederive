// The first line of the review comment under its title: how many problems stop the pull request, or that none does.
export function reviewHeadline(stops, changed) {
  if (stops) return `🛑 **${stops} problem${stops > 1 ? 's' : ''} to read before approving.**`;
  return changed ? '✅ **Nothing to stop on.** Plain-English review of the contract changes in this PR.' : 'No SIR contract changed in this PR.';
}
