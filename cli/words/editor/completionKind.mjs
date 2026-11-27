// What the editor offers to complete where the cursor stands in a contract file.
export function completionKind(place, ruleExpected, head, headHasValues) {
  if (place === 'directive') return 'directive';
  if (ruleExpected) return 'rules';
  if (headHasValues) return 'values';
  if (head === 'LANG') return 'languages';
  return place === 'type' ? 'types' : 'none';
}
