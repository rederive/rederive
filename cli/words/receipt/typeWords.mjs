// A type in plain words, for a receipt: "whole number", "list of text", "text or nothing". A named type is said by its name.
// A tree that is not a type is refused: a malformed tree would fail somewhere further on, so it is rejected here, saying so.
const PLAIN = { text: 'text', bytes: 'bytes', bool: 'yes/no', none: 'nothing', i64: 'whole number', u64: 'whole number (0 or more)', f64: 'number', json: 'any JSON value' };
const NOT_A_TYPE = 'this is not a type tree, so it cannot be said in words';
const isList = Array.isArray;
export function typeWords(t) {
  if (t === null || typeof t !== 'object' || isList(t)) throw new Error(NOT_A_TYPE);
  if (typeof t.named === 'string') return t.named;
  if (typeof t.k !== 'string') throw new Error(NOT_A_TYPE);
  if (t.k === 'text' && isList(t.oneOf)) return `one of ${t.oneOf.join(', ')}`;
  if (t.k === 'union') { if (!isList(t.alts)) throw new Error(NOT_A_TYPE); return t.alts.map(typeWords).join(' or '); }
  if (t.k === 'list') return `list of ${typeWords(t.item)}`;
  if (t.k === 'map') return `lookup from ${typeWords(t.key)} to ${typeWords(t.val)}`;
  if (t.k === 'tuple') { if (!isList(t.items)) throw new Error(NOT_A_TYPE); return `(${t.items.map(typeWords).join(', ')})`; }
  if (t.k === 'record') { if (!isList(t.fields) || !t.fields.every((f) => isList(f) && f.length === 2 && typeof f[0] === 'string')) throw new Error(NOT_A_TYPE);
    return `{ ${t.fields.map(([n, ft]) => `${n}: ${typeWords(ft)}`).join(', ')} }`; }
  return Object.hasOwn(PLAIN, t.k) ? PLAIN[t.k] : t.k;
}
