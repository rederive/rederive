// Whether a TABLE key appears in the recorded answers, given as one searchable text.
export function keySeen(k, hay) {
  const bare = k.replace(/^"(.*)"$/, '$1');
  const cp = bare.match(/^U\+([0-9A-F]{4,6})$/);
  if (cp) { const ch = String.fromCodePoint(parseInt(cp[1], 16)); return hay.includes(ch) || hay.includes(JSON.stringify(ch).slice(1, -1)); }
  if (/^[A-Za-z][\w-]{2,}$/.test(bare) && new RegExp(`(^|[^A-Za-z0-9_])${bare}([^A-Za-z0-9_]|$)`).test(hay.replace(/\\+[ntr]/g, ' '))) return true;
  return hay.includes(JSON.stringify(bare)) || bare.split(/\s+/).filter((w) => w.length > 1).some((w) => hay.includes(JSON.stringify(w)));
}
