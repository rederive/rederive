// How many held functions stand at each of the standings named, as one text; a standing nobody is at is left out.
export function standingCounts(standings, names) {
  return names.map((n) => [standings.filter((s) => s === n).length, n]).filter(([c]) => c > 0).map(([c, n]) => `${c} ${n}`).join(', ');
}
