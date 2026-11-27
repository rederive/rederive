// The line rdv port --grade prints for a round: the port is verified, with what was set aside, or it is not verified this round.
export function portVerdict(v) {
  if (!v.verified) return `\n${v.name} in ${v.driver}: NOT VERIFIED this round. ${v.agreed} of ${v.builders} builds matched every answer; at least two must.`;
  return `\n${v.name} in ${v.driver}: ${v.agreed} of ${v.builders} independent builds, made from the contract alone, match all ${v.heldBack} held-back answers.${v.setAside > 0 ? ` ${v.setAside} recorded answer(s) could not be carried into ${v.driver} at all and were set aside, not counted.` : ''}`;
}
