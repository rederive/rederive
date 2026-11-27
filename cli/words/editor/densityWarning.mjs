// The editor's warning that a contract reads like a transcription of code: given when more than a tenth of its lines are shaped like code.
export function densityWarning(density, hitLines) {
  if (!(density > 0.10)) return null;
  return `transcription density ${(density * 100).toFixed(0)}% > 10% (${hitLines} code-shaped lines): this primary reads like a transcription of one implementation`;
}
