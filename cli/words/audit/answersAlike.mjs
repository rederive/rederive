// Whether two runs of one call answer alike: both refused, or neither refused and the two answers, written out whole in one fixed form, are the same text.
export function answersAlike(a, b) {
  return a.threw || b.threw ? a.threw && b.threw : a.json === b.json;
}
