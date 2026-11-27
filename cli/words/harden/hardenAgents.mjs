// Which agents rdv harden names to be started after the steps it has just taken, in the order it lists them: the builders,
// adversaries and readers of a wave it staged; the differ it staged, and with it the settler when there are points to settle.
// With the audit turned off a wave has no readers, so it is told by its builders, and its adversaries when it has them; and there
// is no differ.
export function hardenAgents(steps, settling, attack, audit) {
  const wave = audit === false
    ? [...(steps.includes('stageBuild') ? ['builders'] : []), ...(attack !== false && steps.includes('stageAttack') ? ['adversaries'] : [])]
    : steps.includes('stageReaders') ? ['builders', ...(attack !== false ? ['adversaries'] : []), 'readers'] : [];
  const close = steps.includes('stageSettler') ? [...(audit === false ? [] : ['differ']), ...(settling ? ['settler'] : [])] : [];
  return [...wave, ...close];
}
