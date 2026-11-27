// Whether a line of a case in a differ's file has a place under the difference above it: an INPUT only where that difference
// has no case yet, an answer (EXPECT, SAME-AS, DIFFERENT-FROM) only where it has an input and no answer yet.
export function diffCase(last, key) {
  if (key === null || !last.any) return false;
  return key === 'INPUT' ? !last.input && !last.badCase : last.input && !last.expect;
}
