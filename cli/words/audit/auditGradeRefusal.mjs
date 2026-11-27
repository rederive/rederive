// Why rdv audit --grade cannot grade yet: what must be on disk first, in the order it is asked for. none: it can grade.
export function auditGradeRefusal(f) {
  if (!f.staged) return `Nothing is staged for an audit of ${f.name}. First: rdv audit ${f.name}`;
  if (!f.codeSame) return `${f.name} has been edited since its readers were staged, so what they read is not what is here. Stage again: rdv audit ${f.name}`;
  if (!f.contractSame) return `${f.name}'s contract has changed since its audit was staged. Stage again: rdv audit ${f.name}`;
  if (f.read < 1) return `No reader has written a reading yet (${f.readings.join(', ')}).`;
  if (!f.differStaged) return `The readings are in. Now stage the differ: rdv audit ${f.name} --diff`;
  if (!f.differIn) return `The differ has not written ${f.differPath} yet. It writes that file even when there is no difference (then it holds the one line: NONE).`;
  return null;
}
