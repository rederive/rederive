// The ways rdv locks ends early once everything is graded: nothing under the path asked for, the answer as JSON, or quiet with nothing stopped. None when it reports in full.
export function locksShortcut(f) {
  if (f.under !== null && f.held === 0) return ['refuseUnder'];
  if (f.json) return ['printJson', 'exitByStops'];
  if (f.quiet && f.stops === 0) return ['exitOk'];
  return null;
}
