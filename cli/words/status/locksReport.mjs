// What rdv locks prints when it reports in full, in order: nothing locked, or the stops, the rows unless quiet, and the tally.
export function locksReport(f) {
  if (f.units === 0) return f.file === null ? ['sayNothingLocked', 'exitOk'] : ['exitOk'];
  return f.quiet ? ['printStops', 'printTally', 'exitByStops'] : ['printStops', 'printRows', 'printTally', 'exitByStops'];
}
