import { hardenStepOutcome } from './hardenStepOutcome.mjs';
import { attackRestage } from './attackRestage.mjs';
// What rdv harden does once one of its steps has run, in order: say what the step printed; then stop the hardening (the step
// failed), or stage the adversaries again and stop (the attack ran no input), or remember how far the hardening has come.
export function hardenStepThen(step, status) {
  const went = hardenStepOutcome(step, status); const restage = attackRestage(step, status);
  const last = { true: ['stop'], false: { true: ['restage'], false: ['remember'] }[restage] }[went.failed];
  return [...{ true: ['say'], false: [] }[went.shown], ...last];
}
