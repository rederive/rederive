// What comes of rdv lock --forget, which takes recorded inputs out of a word by name: the refusal that stops it and the
// exit status, or what is said when they are forgotten. A reason must be given; the file must be a list of argument lists;
// at least one of them must be recorded for this word; and something must be left.
export function forgetOutcome(f) {
  if (!f.reasonOk) return { refusal: 'rdv lock --forget: say why these inputs are not kept (--reason "<one sentence>").', exit: 2, says: null };
  if (f.parseError !== null) return { refusal: `rdv lock --forget: ${f.file} is not JSON (${f.parseError})`, exit: 2, says: null };
  if (!f.lists) return { refusal: 'rdv lock --forget: the file is a JSON list of argument lists, the same form as --inputs.', exit: 2, says: null };
  if (f.forgotten < 1) return { refusal: 'rdv lock --forget: none of those inputs is recorded for this word.', exit: 1, says: null };
  if (f.left < 1) return { refusal: 'rdv lock --forget: that would leave no recorded answer at all.', exit: 1, says: null };
  return { refusal: null, exit: 0, says: `${f.name}: ${f.forgotten} recorded input(s) forgotten. Reason: ${f.why}` };
}
