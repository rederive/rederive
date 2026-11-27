// Every value a SIR type has, when they are few enough to list: a yes/no has two, none has one, an enum has its names, and a
// union, a tuple or a record of such types has what follows from them. null when the type has more values than the cap, or more
// than can be listed at all (text, a number, bytes, a list, a map, any JSON value). The type is a tree as parseType answers it.
// A composition only in that the rows of a tuple or a record are made by cartesian.
import { cartesian } from './cartesian.mjs';

export function typeValues(t, cap) {
  let out;
  if (t.k === 'bool') out = [false, true];
  else if (t.k === 'none') out = [null];
  else if (t.k === 'text' && Array.isArray(t.oneOf)) out = [...t.oneOf];
  else if (t.k === 'union') { out = []; const seen = new Set();
    for (const a of t.alts) { const vs = typeValues(a, cap); if (vs === null) return null;
      for (const v of vs) { const key = JSON.stringify(v); if (!seen.has(key)) { seen.add(key); out.push(v); } } } }
  else if (t.k === 'tuple' || t.k === 'record') { const parts = t.k === 'tuple' ? t.items : t.fields.map((f) => f[1]);
    const each = parts.map((p) => typeValues(p, cap)); if (each.includes(null)) return null;
    const rows = cartesian(each, cap); if (rows === null) return null;
    out = t.k === 'tuple' ? rows : rows.map((row) => Object.fromEntries(t.fields.map((f, i) => [f[0], row[i]]))); }
  else return null;
  return out.length > cap ? null : out;
}
