// What rdv port --grade does first, as a list of steps: refuse when nothing is staged or the contract has changed since staging, else grade, record and report.
export function portGradeStart(staged, stagedSha, contractSha) {
  if (!staged) return ['refuseNotStaged'];
  if (stagedSha !== contractSha) return ['refuseStale'];
  return ['gradeBuilders', 'readQuestions', 'sayBuilders', 'record', 'report'];
}
