// What rdv harden says, before anything else, about each hardening step this project's settings turn off: one line for each, in
// the order attack, audit, settle; none when every one is on.
const STEPS = [['attack', 'the adversarial pass', 'so a word it hardens stops at PENDING, which is not verified'], ['audit', 'the audit', 'so a word it hardens stops at PENDING, which is not verified'], ['settle', 'the settler', 'so the points raised are the coding agent\'s to answer (rdv questions)']];
export function hardenIgnores(attack, audit, settle) {
  const said = { attack, audit, settle };
  return STEPS.filter(([key]) => said[key] === 'off').map(([key, what, then]) => `Note: harden.${key} is off in this project's settings (rdv config): rdv harden skips ${what}, ${then}.`);
}
