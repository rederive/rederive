// Is one word of a request to the remote verifier something it will look at? A word that is not is refused, never run.
const TEXTS = [['name', 200], ['exportName', 200], ['head', 400000]];
const text = (v, max) => typeof v === 'string' && v.length <= max;
export function requestWordOk(w) {
  return Boolean(w) && TEXTS.every(([k, max]) => text(w[k], max)) && (w.base === null || text(w.base, 400000)) && Array.isArray(w.recorded) && w.recorded.length <= 5000;
}
