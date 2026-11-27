// One row of rdv doctor: a part of the judge as the lock recorded it against what is live now.
export function doctorRow(label, lockVal, liveVal) {
  if (liveVal === 'unknown' || liveVal === 'unknown@unknown') return { label, status: 'MISSING', lock: lockVal, live: liveVal };
  if (lockVal === 'unknown' || lockVal === 'unknown@unknown') return { label, status: 'DRIFT', lock: lockVal, live: liveVal };
  return { label, status: lockVal === liveVal ? 'OK' : 'DRIFT', lock: lockVal, live: liveVal };
}
