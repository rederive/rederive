// The steps rdv harden takes now, in order. A project may turn the adversarial pass (attack) or the audit off (rdv config): a step
// turned off is not taken, and the word stops short of CANDIDATE.
export function hardenNext(stage, restart, allIn, settling, attack, audit) {
  if (restart) return ['stageBuild', ...(attack !== false ? ['stageAttack'] : []), ...(audit !== false ? ['stageReaders'] : [])];
  if (!allIn) return ['wait'];
  if (stage === 'wave') return ['gradeBuild', ...(attack !== false ? ['gradeAttack'] : []), ...(audit !== false ? ['stageDiffer'] : []), 'stageSettler'];
  if (stage === 'close') return [...(audit !== false ? ['gradeAudit'] : []), ...(settling ? ['recordAnswers'] : []), 'show'];
  return ['show'];
}
