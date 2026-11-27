// Why rdv build will not stage builds because of the word's recorded answers: it must still give them, and enough of them must
// be held back from builders to judge a build on. A word every one of whose possible inputs is recorded is held completely
// and has nothing to hold back. none: its answers will do.
export function buildAnswersRefusal(f) {
  if (f.state !== 'ok' && f.state !== 'rules') return `${f.name} does not match its own recorded answers (run rdv). Fix that before building from them.`;
  if (f.held >= 5) return null;
  return f.all !== null && f.missing === 0 ? `${f.name} can be given only ${f.all} different input(s), and every one of them is recorded. There is nothing to hold back from a builder, so a blind build would prove nothing more: it is held completely as it is.`
    : `Only ${f.held} of ${f.total} recorded answers are held back from builders, which is too few to judge a build on. Record more first (about one in three is held back): rdv lock ${f.name} --inputs <more.json>`;
}
