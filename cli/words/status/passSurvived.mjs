// Has a word survived an adversarial pass? It has when a pass was clean, or when every input that split the builds in the last
// pass has been settled as one the contract does not cover.
const SPLIT_POINT = /^Builds that followed the same rules give different answers for /;
export function passSurvived(challenges, points) {
  if (challenges.some((c) => c.clean)) return true; const last = challenges.at(-1); if (!last || last.inputs < 20) return false;
  const splits = points.filter((p) => p.from === `adversary, pass ${challenges.length}` && SPLIT_POINT.test(p.text));
  return splits.length > 0 && splits.length === last.disagreements && splits.every((p) => ['ENVELOPE', 'SIG', 'OUT-OF-DOMAIN'].includes(p.by));
}
