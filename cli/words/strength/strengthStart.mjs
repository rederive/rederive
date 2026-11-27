// What rdv strength measures: one named word, every held word when none is named, or nothing when the name is not locked.
export function strengthStart(named, found) {
  if (named === null) return ['measureAll'];
  return [found ? 'measureOne' : 'refuseUnknown'];
}
