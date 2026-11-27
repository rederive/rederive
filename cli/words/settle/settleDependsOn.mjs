// A point answered "by": "DEPENDS-ON <word>": in a composition, what a word it calls does inside is that word's contract to
// answer. The word must be one this contract is composed from. The answer says what the point becomes, or why the row cannot stand.
export function settleDependsOn(id, by, word, deps, sentence) {
  const d = deps.find((x) => x.word === word || x.name === word);
  if (!d) return { bad: `${id}: "by": "DEPENDS-ON <word>" names one of the words this contract is composed from (${deps.map((x) => x.word).join(', ') || 'it names none'}). Got ${JSON.stringify(by)}`, by: null, answer: null, decided: null };
  if (sentence === null) return { bad: `${id}: say in one sentence why it is ${d.word}'s to answer ("answer")`, by: null, answer: null, decided: null };
  return { bad: null, by: `DEPENDS-ON ${d.word}`, answer: sentence, decided: null };
}
