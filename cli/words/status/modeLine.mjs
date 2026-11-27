// The first line of rdv's status: whether rederive is on for this project, off for it, or not set up on this machine.
export function modeLine(mode) {
  if (mode === 'off') return 'rederive is off for this project (rdv setup --here full turns it on).';
  if (mode === null) return 'rederive is not set up on this machine yet. Run: rdv setup';
  return `rederive is on for this project (${mode}).`;
}
