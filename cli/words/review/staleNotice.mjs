// The paragraph of the review that names the language files a pull request left bound to the old contract.
export function staleNotice(stale) {
  if (!stale.length) return '';
  const many = stale.length > 1;
  return `\n\n> 🔗 In this PR, the ${stale.join(', ')} file${many ? 's are' : ' is'} still bound to the old contract (STALE): \`rdv check\` refuses ${many ? 'them' : 'it'} until re-bound.`;
}
