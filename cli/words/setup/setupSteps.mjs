// The steps rdv setup takes to set the machine up, in order, from what it knows before it starts.
import { setupGate } from './setupGate.mjs';
import { setupStepsFrom } from './setupStepsFrom.mjs';
export function setupSteps(f) {
  return setupStepsFrom(f.mode, f.modes, f.devRun, setupGate(f.args, f.tty), f.claude);
}
