// The standing of a held function, from the facts about it. One word decides this for every receipt, status line and gate.
// A word the coding agent attested (where a project lets it) stands as ATTESTED while it would otherwise be a candidate or verified:
// below ACCEPTED, and its name always says who attested it and that no person has.
const ATTESTED = 'ATTESTED by the coding agent, no person has declared it';
export function standingOf(f) {
  if (!f.built) return f.recordedOnly ? 'RECORDED, not built yet' : f.hasRules ? 'DRAFT' : 'LOCKED';
  if (f.editedSinceBuilt) return 'LOCKED, edited since it was built';
  if (f.accepted) return 'ACCEPTED';
  const earned = f.outsideAnswers >= 5 ? 'VERIFIED' : f.cleanChallenge && f.cleanAudit && f.openPoints === 0 ? 'CANDIDATE' : 'PENDING';
  return f.attested && earned !== 'PENDING' ? ATTESTED : earned;
}
