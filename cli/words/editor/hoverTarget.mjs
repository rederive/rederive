// What kind of thing the cursor rests on, for the editor's hover: the name of a rule, the directive that starts the line, an attribute, or a value.
export function hoverTarget(refName, ownName, word, start, attributeName) {
  const atStart = start === 0;
  if (refName !== null && !(atStart && ownName === refName)) return 'rule';
  if (atStart) return ownName === word ? 'directive' : 'value';
  return attributeName ? 'attribute' : 'value';
}
