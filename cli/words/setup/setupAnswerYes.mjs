// Whether what the person typed at rdv setup's "Go ahead?" means yes.
export function setupAnswerYes(answer) {
  const a = answer.trim().toLowerCase();
  return a === 'y' || a === 'yes';
}
