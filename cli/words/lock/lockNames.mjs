// The names a new lock goes under: the name the word is held as, and, when that is not the name the code exports, the
// exported symbol; for a word recorded from a reference, also where that reference is.
export function lockNames(exp, named, as, reference, rel) {
  const held = named ?? as ?? exp;
  if (named && named !== exp) return { export: held, symbol: exp, reference: reference ?? `${rel} (${exp})` };
  return { export: held, symbol: as && as !== exp ? exp : null, reference: null };
}
