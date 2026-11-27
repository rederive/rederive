// Whether every agent staged for the stage a word's hardening is at has written its file. Nobody is waited for in a step the
// project turned off (attack: the adversaries; audit: the readers and the differ).
export function hardenAllIn(facts, attack, audit) {
  if (facts.stage === 'wave') return facts.buildersIn >= facts.buildersOut && (attack === false || facts.adversariesIn >= facts.adversariesOut) && (audit === false || facts.readersIn >= facts.readersOut);
  if (facts.stage === 'close') return (audit === false || facts.differIn) && (!facts.settling || facts.answersIn);
  return true;
}
