// The steps rdv setup takes to set the machine up, in order, once what stands before the plan is known.
export function setupStepsFrom(mode, modes, devRun, gate, claude) {
  if (!modes.includes(mode)) return ['refuseMode'];
  const head = devRun ? ['devNote', 'plan'] : ['plan'];
  if (gate === 'dryRun' || gate === 'planOnly') return [...head, gate];
  return [...head, ...(gate ? [gate] : []), 'writeConfig', ...(claude ? ['plugin'] : []), 'tools', 'done'];
}
