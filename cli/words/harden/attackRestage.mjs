// Whether rdv harden stages the adversaries again after a step: it does when the step that graded the attack ended with the
// status that says no attack input was run (3). Such a grading is not a pass, so the hardening does not go on from it.
export function attackRestage(step, status) {
  return step === 'gradeAttack' && status === 3;
}
