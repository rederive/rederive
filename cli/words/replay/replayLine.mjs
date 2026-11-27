// One word's line in the report of a differential audit (rdv replay on this machine), for every standing but changed: the
// word behaves the same, is new, is gone, did not finish, or could not be run. none for any other standing.
export function replayLine(f) {
  if (f.status === 'same') return `  same     ${f.head}${f.ran} hidden cases`;
  if (f.status === 'new') return `  new      ${f.head}not in ${f.base}: nothing to compare it with`;
  if (f.status === 'gone') return `  GONE     ${f.head}${f.why}`;
  if (f.status === 'hung') return `  HUNG     ${f.head}did not finish in 90 seconds on a hidden case`;
  if (f.status === 'broke') return `  BROKE     ${f.head}${f.why}`;
  return null;
}
