// Why rdv attest refuses to record an attestation, as one sentence; none when it may. Only where the project lets the coding agent
// attest (declare.by agent), only with a note saying why, and only for a word that has earned being put to a person.
export function attestRefusal(name, declareBy, standing, earned, note) {
  if (declareBy !== 'agent') return `rdv attest: in this project only a person declares a word working as expected (declare.by is person). Nothing was recorded. A person declares ${name} with rdv accept; a person who wants the coding agent to attest words instead chooses that with rdv config set declare.by agent.`;
  if (!earned) return `rdv attest: ${name} stands as ${standing}, so it cannot be attested. Only a word that could be put to a person (a candidate or a verified word) can be. Nothing was recorded.`;
  return /^[ \t\n\r]*$/.test(note) ? `rdv attest: say why the coding agent attests ${name}: rdv attest ${name} --note "<why>". Nothing was recorded.` : null;
}
