// Why rdv challenge will not stage or grade adversaries for a word: there must be a build to attack (or one staged in the same
// wave), and the code must be the code that was built. none: it may go on.
export function challengeRefusal(f) {
  if ((!f.built && !f.early) || !f.staged) return `${f.name} has not been built from written rules, so there is nothing to challenge. First: rdv build ${f.name} --rules <rules.txt> --into <file>`;
  if (!f.early && !f.sameCode) return `${f.name} has been edited since it was built. Build it again before challenging it.`;
  return null;
}
