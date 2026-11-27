// The steps rdv init takes, in order, once it is known whether it is refused.
export function initStepsFrom(refusal, gate, tty, profile, refresh) {
  if (refusal) return [refusal];
  const lead = gate === 'confirm' ? [tty ? 'confirm' : 'planOnly'] : [];
  if (profile === null) return [...lead, 'sections', 'genericAgents', 'hooks', 'settings', 'ghAction', 'precommit', 'report', 'nextSteps'];
  return [...lead, 'profileFiles', 'sections', 'staleAgents', 'profileLines', ...(refresh > 0 ? ['refresh'] : []), 'hooks', 'plugin', 'settings', 'ghAction', 'precommit', 'lock', 'report', 'nextSteps', 'doctor'];
}
