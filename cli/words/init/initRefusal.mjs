// Why rdv init stops before it plans anything: its arguments do not fit together, or the profile asked for is not there.
export function initRefusal(gate, profile, profileDir) {
  if (gate === 'refuse') return 'refuseArgs';
  return profile !== null && profileDir === null ? 'noProfile' : null;
}
