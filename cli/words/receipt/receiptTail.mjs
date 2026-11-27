// The last lines of a receipt: what could not be recorded, how often its answers were changed on purpose, and whether it
// still matches right now.
export function receiptTail(f) {
  const out = [];
  if (f.setAside > 0) out.push(`  Not covered: ${f.setAside} input(s) could not be recorded (${f.firstWhy}${f.setAside > 1 ? ', …' : ''}).`);
  if (f.relocks > 0) out.push(`  Changed on purpose ${f.relocks} time(s); last ${f.lastAt}: ${f.lastChanged} answer(s)${f.lastReason ? `, "${f.lastReason}"` : ''}.`);
  out.push(f.state === 'ok' ? '  Now:     still matches.' : `  Now:     STOP. ${f.state === 'changed' ? `${f.missCount} of ${f.total} answers changed` : f.why}.`);
  return out;
}
