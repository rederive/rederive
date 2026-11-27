// The standing of rdv's own row in rdv doctor, once its versions have been compared: a lock that never recorded a commit is stale, not drifted.
export function rdvRowStatus(versionStatus, recorded, agree) {
  if (versionStatus !== 'OK') return versionStatus;
  if (!recorded) return 'STALE-LOCK';
  return agree ? 'OK' : 'DRIFT';
}
