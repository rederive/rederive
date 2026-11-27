// What one line a harness sent back is: a throw, a harness fault, an answer, or not an envelope at all.
export function envelopeKind(key, isText) {
  if (key === 'throw' && isText) return 'throw';
  if (key === 'harness' && isText) return 'harness';
  return key === 'ok' ? 'ok' : 'bad';
}
