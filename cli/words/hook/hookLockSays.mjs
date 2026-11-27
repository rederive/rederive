// What the edit hook says after checking the held functions of an edited file: the check did not finish, or a held function
// changed (then what the check printed, and what to do now). none: nothing changed.
export function hookLockSays(status, rel, printed, whatNow) {
  if (status === null) return `STOP  The check on ${rel} did not finish in 20 seconds. The edit may have made a locked function loop forever or grow without end. Run: rdv`;
  return status === 1 ? `${printed}\n\n${whatNow}` : null;
}
