// What came of running a word's two versions for the held-out verifier, given what each run said went wrong (none when it
// ran): both ran; the later version itself broke; or something could not be run, which is no evidence about the word.
const WORD = ['it does not load, or does not export the function', 'it did not finish in time'];
export function runOutcome(base1, base2, head, headCount, cases) {
  if (base1 !== null || base2 !== null) return 'unjudged';
  if (head !== null) return WORD.includes(head) ? 'headBroke' : 'unjudged';
  return headCount === cases ? 'ran' : 'headBroke';
}
