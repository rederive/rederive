// Has a word earned being put to a person? A candidate or a verified word has, and so has one the coding agent attested: only a
// person's declaration makes it accepted.
export function earnedDeclaration(standing) {
  return standing === 'CANDIDATE' || standing === 'VERIFIED' || standing === 'ATTESTED by the coding agent, no person has declared it';
}
