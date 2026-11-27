// The one key of a map that has exactly one, or null for anything else.
export function singleKey(v) {
  return v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 ? Object.keys(v)[0] : null;
}
