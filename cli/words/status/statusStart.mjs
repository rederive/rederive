// What rdv status does first, as an ordered list of steps: say the mode, then stop at nothing locked, refuse an unknown --require, or go on to grade.
export function statusStart(units, need, allowed) {
  if (units === 0) return ['sayMode', 'sayNothingLocked'];
  if (need !== null && !allowed.includes(need)) return ['sayMode', 'refuseRequire'];
  return ['sayMode', 'grade'];
}
