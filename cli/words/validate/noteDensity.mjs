// The warning for a contract that is mostly notes, or none: more than half of its directives are NOTE.
export function noteDensity(notes, directives) {
  if (directives > 0 && notes / directives > 0.5) return `${notes}/${directives} directives are NOTE`;
  return null;
}
