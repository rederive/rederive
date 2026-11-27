// What rdv init --refresh does with one file the profile ships, from the digests of the three versions it knows.
export function refreshAction(existingSha, profileSha, recordedSha, force) {
  if (existingSha === null) return 'create';
  if (existingSha === profileSha) return 'current';
  if (recordedSha !== null && existingSha === recordedSha) return 'refresh';
  return force ? 'overwrite' : 'refuse';
}
