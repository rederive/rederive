// What rdv audit does, in order, for the mode it was run in: the refusal that stops it, or the steps it takes. A word with
// no written rules, or only recorded from a reference, has nothing to audit. Staging readers needs nothing more; staging a
// differ and grading each have their own conditions, and a differ staged after the contract changed first takes up the
// contract as it now stands.
export function auditPlan(f) {
  const refusal = f.rules === 0 ? `${f.name} has no written rules, so there is nothing to compare a reading of its code with. Give it a contract first: rdv lock ${f.name} --rules <file>`
    : f.recordedOnly ? `${f.name} is only recorded from a reference; there is no code of its own to read yet.`
      : f.mode === 'grade' ? f.gradeRefusal : f.mode === 'diff' ? f.diffRefusal : null;
  if (refusal !== null) return { refusal, steps: [] };
  const steps = { grade: ['readDifferences', 'runCases', 'recordAudit'], diff: f.contractSame ? ['stageDiffer'] : ['adoptContract', 'stageDiffer'], stage: ['stageReaders'] };
  return { refusal: null, steps: steps[f.mode] };
}
