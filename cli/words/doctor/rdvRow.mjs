// rdv's own row in rdv doctor: the rdv the lock recorded against the rdv that is running.
import { doctorRow } from './doctorRow.mjs';
import { rdvVersionShown } from './rdvVersionShown.mjs';
import { commitsAgree } from './commitsAgree.mjs';
import { rdvRowStatus } from './rdvRowStatus.mjs';
export function rdvRow(f) {
  const byVersion = doctorRow('rdv', f.lockVersion, f.liveVersion);
  const status = rdvRowStatus(byVersion.status, f.recorded, commitsAgree(f.lockCommit, f.liveCommit));
  return { label: 'rdv', status, lock: rdvVersionShown(f.lockVersion, f.recorded, f.lockCommit), live: rdvVersionShown(f.liveVersion, true, f.liveCommit) };
}
