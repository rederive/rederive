// What rdv doctor does for a project: say there is no lock, print one line, or print the full report; and its exit code.
export function doctorPlan(f) {
  if (!f.hasLock) return { steps: ['noLock'], code: 0 };
  const code = f.strict && f.statuses.some((s) => s !== 'OK') ? 1 : 0;
  if (f.brief) return { steps: ['brief'], code };
  return { steps: f.portable === false ? ['header', 'rows', 'commands', 'note'] : ['header', 'rows', 'commands'], code };
}
