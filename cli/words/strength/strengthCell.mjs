// How a word's measured strength reads in one cell of rdv's status: breaks caught, nothing to break, or not measured.
export function strengthCell(strength) {
  if (strength === null) return 'strength not measured';
  return strength.total > 0 ? `catches ${strength.caught}/${strength.total}` : 'nothing to break';
}
