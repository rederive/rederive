// How rdv check names one variant of a unit at the start of its line: a mark, the variant, and what it is anchored to. Nothing for a unit with the one plain variant.
export function variantLabel(single, good, variant, anchorKind, anchorRef) {
  if (single) return [];
  const segs = [good ? { tone: 'good', text: '✓ ' } : { tone: 'bad', text: '✗ ' }, { tone: 'bold', text: variant }];
  if (anchorKind !== null) segs.push({ tone: 'dim', text: ` ⟂ ${anchorKind}${anchorRef ? ':' + anchorRef : ''}` });
  segs.push({ tone: 'plain', text: '  ' });
  return segs;
}
