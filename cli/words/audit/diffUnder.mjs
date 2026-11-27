// A line of a differ's file that does not start a difference, read against the difference above it: is it dropped (it belongs to a
// case that could not be read), does it say the contract refuses, or is it to be read on as a line of a case.
const ANSWERS = ['EXPECT', 'SAME-AS', 'DIFFERENT-FROM'];
export function diffUnder(last, line) {
  if (last.badCase && (line.throws || ANSWERS.includes(line.key))) return 'skip';
  if (line.throws && last.input) return 'throws';
  return 'next';
}
