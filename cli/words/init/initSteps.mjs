// The steps rdv init takes, in order, from its arguments and what it found.
import { initRefusal } from './initRefusal.mjs';
import { initStepsFrom } from './initStepsFrom.mjs';
export function initSteps(f) {
  return initStepsFrom(initRefusal(f.gate, f.profile, f.profileDir), f.gate, f.tty, f.profile, f.refresh);
}
