// What the review of a pull request does for one changed contract, in order.
export function contractReviewSteps(rewrote, oracleState, changes, testsChanged) {
  const head = [...(rewrote ? ['stopRewritten'] : []), ...(oracleState !== null && oracleState !== 'ok' ? ['stopUnreadable'] : [])];
  if (changes === 0 && !testsChanged) return [...head, 'formattingOnly'];
  return [...head, ...(rewrote ? ['noteRewritten'] : []), 'full'];
}
