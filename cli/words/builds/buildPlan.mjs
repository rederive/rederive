// What rdv build does, in order: the refusal that stops it with its exit code, or the steps it takes. Grading is one step.
// Staging needs rules and a place, rules that are not locked by a person's declaration, and at least one rule; then the
// contract is written, its debt, its place and its recorded answers are checked, and the builders are staged.
export function buildPlan(f) {
  if (f.grade) return { refusal: null, exit: 0, steps: ['gradeBuilds'] };
  if (f.rulesRefusal !== null) return { refusal: f.rulesRefusal, exit: 2, steps: [] };
  if (f.acceptedBy !== null) return { refusal: `The rules for ${f.name} are locked: ${f.acceptedBy} declared it working as expected on ${f.acceptedAt}. To change them, reopen it first: rdv accept ${f.named} --reopen --by <name> --reason "<why>"`, exit: 1, steps: [] };
  if (f.rules < 1) return { refusal: 'rdv build: the rules file has no rules. Write one plain sentence per line, or R1 R2 … lines.', exit: 2, steps: [] };
  return { refusal: null, exit: 0, steps: ['writeContract', 'checkDebt', 'checkPlace', 'checkAnswers', 'stageBuilders'] };
}
