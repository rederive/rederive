// The end of rdv doctor's one-line report: which parts of the judge drifted, which locks are stale or legacy, or OK.
export function doctorTail(rows) {
  const drifted = rows.filter((r) => r.status === 'DRIFT' || r.status === 'MISSING').map((r) => r.label);
  const stale = rows.filter((r) => r.status === 'STALE-LOCK').map((r) => r.label);
  const legacy = rows.filter((r) => r.status === 'LEGACY-LOCK').map((r) => r.label);
  const parts = [];
  if (drifted.length) parts.push(`DRIFT: ${drifted.join(', ')}`);
  if (stale.length) parts.push(`STALE-LOCK: ${stale.join(', ')}`);
  if (legacy.length) parts.push(`LEGACY-LOCK: ${legacy.join(', ')}`);
  return parts.length ? parts.join('; ') : 'OK';
}
