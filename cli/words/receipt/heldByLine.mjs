// The receipt line that says how many recorded answers hold a word, and how many of them no builder is shown.
export function heldByLine(total, heldBack, built) {
  return `  Held by: ${total} recorded answers, captured by running the code. ${heldBack} of them are held back from any ${built ? 'rebuild' : 'future rebuild'}.`;
}
