// Which kind of answer a row of a settle answers file gives, from what it names: the person, a word the contract is
// composed from, or a line of the contract.
export function settleRoute(by, head) {
  if (by === 'person') return 'person';
  return head === 'DEPENDS-ON' ? 'dependsOn' : 'line';
}
