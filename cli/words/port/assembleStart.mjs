// What rdv assemble does first, as a list of one step: show its usage, check an assembled package, refuse a driver that cannot assemble, or gather the graded words.
export function assembleStart(out, check, canAssemble) {
  if (out === null) return ['refuseUsage'];
  if (check) return ['check'];
  if (!canAssemble) return ['refuseDriver'];
  return ['gather'];
}
