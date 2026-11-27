// What rdv harden remembers after a step has run: how far the hardening has got, and whether a settler was staged with the differ.
// The wave is staged once its last staging step has run, which is an earlier one when the project turned the audit (and the attack)
// off; a close with the audit off is finished when the word is shown.
const STAGE_AFTER = { stageReaders: 'wave', stageSettler: 'close', gradeAudit: 'done' };
export function hardenKept(step, keptStage, keptSettling, open, attack, audit) {
  const lastStaged = audit === false && (step === 'stageAttack' || (step === 'stageBuild' && attack === false));
  const closed = audit === false && step === 'show' && keptStage === 'close';
  return { stage: lastStaged ? 'wave' : closed ? 'done' : STAGE_AFTER[step] ?? keptStage ?? 'none', settling: step === 'stageSettler' ? open > 0 : keptSettling };
}
