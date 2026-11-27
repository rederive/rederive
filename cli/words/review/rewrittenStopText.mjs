// The Stop the review gives when answers captured from a package were rewritten by hand.
export function rewrittenStopText(count, hidden, source) {
  return `${count} existing test answer${count > 1 ? 's were' : ' was'} rewritten${hidden ? ` (${hidden} of them hidden from the builders)` : ''}. These answers were captured by running ${source}, and the contract still says to match ${source} exactly. Running it again gives back the old answer, so the new one came from the author, not the package. The gate passes because the test now agrees with the change it is supposed to check.`;
}
