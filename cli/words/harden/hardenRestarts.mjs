// Whether hardening a word starts again from the beginning: nothing is staged, or what was staged is about code or a contract that is gone.
export function hardenRestarts(facts) {
  if (facts.stage === 'none') return true;
  if (facts.stage === 'done') return facts.codeChanged || !facts.built;
  return facts.codeChanged || facts.contractChanged;
}
