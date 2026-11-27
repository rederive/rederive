// What rdv strength says of one word once it has tried to measure it: it is in STOP, it could not be measured, or its score, and for a word asked for by name what the score leaves uncaught.
export function strengthSaid(f) {
  if (!f.ok) return ['sayInStop'];
  if (!f.measured) return ['sayNotMeasured'];
  if (!f.named) return ['sayScore'];
  if (f.total === 0) return ['sayScore', 'sayNothingToBreak'];
  return f.missed > 0 ? ['sayScore', 'sayMissed'] : ['sayScore'];
}
