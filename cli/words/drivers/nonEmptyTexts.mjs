// Whether a value is a list of one or more texts, none of them empty: what a driver's list of file patterns or watch words must be.
export function nonEmptyTexts(v) {
  return Array.isArray(v) && v.length > 0 && !v.some((x) => typeof x !== 'string' || !x);
}
