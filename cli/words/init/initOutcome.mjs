// How rdv init ends: every line of its report, heading first, its exit code, and whether it stops there.
export function initOutcome(planned, dryRunAsked, declined, report) {
  if (!planned) return { lines: ['rederive init — the frame is installed (prompt / hook / seal):', ...report], code: 0, done: false };
  const head = 'rdv init — PLAN (nothing written yet):';
  if (dryRunAsked) return { lines: [head, ...report, '', 'DRY RUN — nothing was written.'], code: 0, done: true };
  return { lines: [head, ...report, '', declined ? 'Declined — nothing was written. Re-run and answer y, or pass --yes, to apply.' : 'PLAN ONLY — nothing was written (no TTY and no --yes). Re-run with --yes to apply.'], code: 1, done: true };
}
