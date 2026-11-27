// What rdv harden makes of one step it ran: whether the hardening stops there, and whether what the step said is shown.
// A staging step and the grade of the builds must pass; what a staging step says is kept quiet unless it failed.
const MUST_PASS = ['stageBuild', 'gradeBuild', 'stageAttack', 'stageReaders', 'stageDiffer'];
const QUIET = ['stageBuild', 'stageAttack', 'stageReaders', 'stageDiffer', 'stageSettler'];
export function hardenStepOutcome(step, status) {
  const failed = status !== 0 && MUST_PASS.includes(step);
  return { failed, shown: failed || !QUIET.includes(step) };
}
