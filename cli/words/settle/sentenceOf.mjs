// The one sentence an answer to a point must give: a text of at least 12 characters once trimmed. none when it is not one.
export function sentenceOf(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length < 12 ? null : t;
}
