// What a lock's contract names as the authority for its answers: the reference they were recorded from, or the code itself
// as it behaved when locked, at the commit it was locked at when there is one.
export function anchorLine(reference, source, name, git) {
  return reference !== null ? `the answers were recorded by running ${reference}` : `${source} export ${name}${git ? ` at git ${git}` : ''}, as it behaved when locked`;
}
