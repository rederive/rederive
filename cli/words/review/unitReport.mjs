// The row of the review's report for one changed contract: pass or fail, what changed, its tests, its bindings and its citations.
export function unitReport(u) {
  return { status: u.stopped ? 'fail' : 'pass',
    change: u.tested.length ? u.tested.join(', ') : u.changes ? 'prose only' : 'tests only',
    tests: u.tests,
    bindings: u.stale.length ? `✗ ${u.stale.join(', ')} stale` : '✓',
    citations: u.contradicted ? '✗ contradicted' : '✓' };
}
