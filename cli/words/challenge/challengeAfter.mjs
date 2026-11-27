import { attackPass } from './attackPass.mjs';
// What rdv challenge --grade does once the attack inputs have been run: what the pass amounts to (the word attackPass), the
// steps that follow from it, in order, and the exit code. A pass that ran nothing keeps its questions and records no pass;
// only a clean pass keeps its inputs as recorded answers.
export function challengeAfter(f) {
  const pass = attackPass(f);
  const then = { nothing: { steps: ['report', 'keepQuestions'], exit: 3 }, split: { steps: ['report', 'recordPass', 'receipt'], exit: 1 },
    few: { steps: ['report', 'recordPass', 'receipt'], exit: 1 }, clean: { steps: ['report', 'recordPass', 'keepInputs', 'receipt'], exit: 0 } };
  return { kind: pass.kind, says: pass.says, steps: then[pass.kind].steps, exit: then[pass.kind].exit };
}
