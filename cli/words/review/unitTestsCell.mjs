// The tests cell of the review's report for one changed contract.
export function unitTestsCell(tally, tested) {
  if (tally === null) return tested ? '✗ unchanged' : '✓ unchanged';
  if (tally.state !== 'ok') return '✗ unreadable';
  if (tally.rewritten) return `✗ ${tally.rewritten} answer${tally.rewritten > 1 ? 's' : ''} rewritten`;
  return `✓ ${tally.delta}`;
}
