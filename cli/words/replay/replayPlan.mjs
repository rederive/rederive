// What rdv replay does, in order: the refusal that stops it, or the steps it takes. With nothing held there is nothing to
// replay. With a held-out verifier the words are sent there, and those that are not JavaScript are judged on this machine
// after it; without one every word is run here and the result is printed as a report or as JSON.
export function replayPlan(f) {
  if (f.units < 1) return { refusal: 'Nothing is held here yet, so there is nothing to replay. (Words are replayed; see rdv glue for the logic that is in no word.)', steps: [] };
  if (f.remote !== null) return { refusal: null, steps: ['checkOut', 'askVerifier', ...(f.foreign > 0 ? ['judgeForeignHere'] : []), 'leave'] };
  return { refusal: null, steps: ['checkOut', 'runHere', f.json ? 'printJson' : 'printReport', 'leave'] };
}
