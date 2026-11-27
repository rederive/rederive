// The line of a word's receipt that says how its last audit set claimed differences aside when no answer from the contract was
// there to check: by the code answering as the independent builds do. That is a weaker ground than a checked answer, and the
// receipt says so wherever it applies; where it does not apply there is no line.
export function auditBuildsLine(audits, noted) {
  if (noted === null || noted.round !== audits || noted.cleared < 1) return null;
  return `  Of the claimed difference(s) its last audit ran and set aside, ${noted.cleared} were set aside because the code answers as the ${noted.builds} independent builds do on that input. No answer written out from the contract was checked for them: this is agreement among builds made from the same rules, which is weaker than a checked answer.`;
}
