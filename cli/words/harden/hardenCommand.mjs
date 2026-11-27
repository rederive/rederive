// The rdv command that one step of rdv harden runs, as its arguments. Every step is a command that can also be run alone.
export function hardenCommand(step, c) {
  const all = {
    stageBuild: ['build', c.name, '--n', String(c.builders), ...(c.rules === null ? [] : ['--rules', c.rules]), ...(c.decisions === null ? [] : ['--decisions', c.decisions]), ...(c.loose ? ['--loose'] : [])],
    stageAttack: ['challenge', c.name, '--n', String(c.adversaries), '--with-build'], stageReaders: ['audit', c.name, '--n', String(c.readers)],
    gradeBuild: ['build', c.name, '--grade', ...(c.replace ? ['--replace'] : [])], gradeAttack: ['challenge', c.name, '--grade'], stageDiffer: ['audit', c.name, '--diff'], stageSettler: ['settle', c.name, '--stage'],
    gradeAudit: ['audit', c.name, '--grade'], recordAnswers: ['settle', c.name, '--answers', c.answers], show: ['show', c.name, '--no-strength'] };
  return all[step];
}
