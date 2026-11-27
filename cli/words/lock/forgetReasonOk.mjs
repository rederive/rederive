// Is this enough of a reason to forget recorded inputs? A sentence, not a word.
export function forgetReasonOk(why) {
  return Boolean(why) && why.trim().length >= 12;
}
