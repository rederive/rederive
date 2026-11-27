// One line of a grade: how many answers matched of those that could be run, and how many were set aside as narrowed.
export function tallyText(pass, ran, narrowed) {
  return `${pass}/${ran}${narrowed ? ` (${narrowed} narrowed)` : ''}`;
}
