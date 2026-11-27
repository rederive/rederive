// The last paragraph of a differential audit's report: nothing differs, or what to do about what does. In the coarse form
// the cases are not shown and are not to be looked for.
export function replayClosing(bad, coarse, nextRound) {
  if (!bad) return '\nNo word behaves differently on any hidden case.';
  return coarse ? '\nThe cases are not shown, and looking for them is not the job. If the change was meant to keep behaviour, find what it broke in general. If it was meant to change behaviour, say so to the person: they can see the cases.'
    : `\nIf these changes were intended, record them the usual way (rdv relock). The cases shown here are now known: for the next audit use another round (--round ${nextRound}).`;
}
