// The languages whose file is there but is not bound to the contract as it now reads.
export function staleLangs(bound) {
  return bound.filter((l) => l.status !== null && l.status !== 'ok').map((l) => l.lang);
}
