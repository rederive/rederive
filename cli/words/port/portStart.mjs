// What rdv port does first, as a list of steps: refuse when no word is named or the name is not held, refuse a word with no written rules, or go on to read its signature.
export function portStart(named, held, rules) {
  if (!held) return [named === null ? 'refuseUnnamed' : 'refuseNotHeld'];
  if (rules === 0) return ['open', 'refuseNoRules'];
  return ['open', 'readSig'];
}
