// The line of rdv's status that counts contract debt across the project, or none when no word has any.
export function debtSummary(items, words, ruled) {
  if (items <= 0) return null;
  return `\n  Contract debt: ${items} item(s) in ${words} of the ${ruled} word(s) with rules. rdv show <name> lists them; rdv build needs them cleared.`;
}
