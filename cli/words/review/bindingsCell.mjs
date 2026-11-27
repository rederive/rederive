// The bindings cell of the review's report for a new contract: each language with a tick or a cross.
export function bindingsCell(bound) {
  if (!bound.length) return '–';
  return bound.map((l) => `${l.lang} ${l.status === 'ok' ? '✓' : '✗'}`).join(' ');
}
