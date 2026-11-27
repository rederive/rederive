// Why rdv audit --diff cannot stage a differ yet: there must be an audit staged, at least one reading written, and the code
// must be the code the readers were given. A contract that has changed since is no refusal: the readings are of the code.
// none: a differ can be staged.
export function auditDiffRefusal(f) {
  if (!f.staged) return `Nothing is staged for an audit of ${f.name}. First: rdv audit ${f.name}`;
  if (f.read < 1) return `No reader has written a reading yet (${f.readings.join(', ')}).`;
  if (!f.codeSame) return `${f.name} has been edited since its readers were staged, so what they read is not what is here. Stage again: rdv audit ${f.name}`;
  return null;
}
