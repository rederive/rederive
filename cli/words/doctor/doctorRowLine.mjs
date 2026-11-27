// The line rdv doctor prints for one row of its report.
export function doctorRowLine(r) {
  if (r.status === 'OK') return `  ${r.label}: OK`;
  if (r.status === 'STALE-LOCK') return `  ${r.label}: STALE-LOCK (lock ${r.lock}, live ${r.live}) — re-run rdv init to record the commit`;
  if (r.status === 'LEGACY-LOCK') return `  ${r.label}: LEGACY-LOCK (the lock records the retired lab, ${r.lock}; live sir-factory ${r.live}) — re-run rdv init to lock sir-factory`;
  return `  ${r.label}: ${r.status}${r.status === 'DRIFT' ? ` (lock ${r.lock}, live ${r.live})` : ''}`;
}
