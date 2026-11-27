// The one thing rdv setup does instead of setting the machine up, when its arguments ask for one: help, status, the verifier, this project's mode.
export function setupAsideStep(help, status, verifierStep, hereStep) {
  if (help) return 'usage';
  if (status) return 'status';
  return verifierStep ?? hereStep;
}
