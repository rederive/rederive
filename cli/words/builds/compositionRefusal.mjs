// Why a builder's file is not a composition of the words it was handed, or none when it is one.
export function compositionRefusal(c) {
  const other = c.imports.filter((f) => !/^\.\/words\.[mc]?[jt]s$/.test(f));
  if (other.length) return `it imports ${other[0]}: a composition imports the words it was handed and nothing else`;
  if (c.unreadable !== null) return `it cannot be read: ${c.unreadable}`;
  if (c.decisions > c.max) return `it decides ${c.decisions} times: a composition calls words and decides ${c.allowance}${c.max === 1 ? '' : ' (the setting it was staged at)'}. What it decides belongs in a word of its own`;
  if (c.changes.length) return `it changes ${c.changes.join(' and ')} itself. A composition has no footprint of its own: whatever changes, a word changes it, and that word's contract says so (STATE)`;
  if (c.uncalled.length) return `it does not call ${c.uncalled.join(' or ')}. A composition calls every word its contract names (it was handed ${c.handed.join(', ')})`;
  return null;
}
