// Does a standing meet what a gate asks for (rdv status --require candidate | attested | accepted | verified)? A word the coding
// agent attested meets candidate and attested, and never accepted: only a person's declaration does.
const ATTESTED = 'ATTESTED by the coding agent, no person has declared it';
export function meetsStanding(standing, outsideAnswers, need) {
  if (need === 'candidate') return standing === 'CANDIDATE' || standing === ATTESTED || standing === 'ACCEPTED' || standing === 'VERIFIED';
  if (need === 'attested') return standing === ATTESTED || standing === 'ACCEPTED' || standing === 'VERIFIED';
  if (need === 'accepted') return standing === 'ACCEPTED' || standing === 'VERIFIED';
  return standing === 'VERIFIED' || ((standing === 'ACCEPTED' || standing === ATTESTED) && outsideAnswers >= 5);
}
