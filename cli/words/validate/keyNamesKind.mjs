// Whether a TABLE key only names a kind of value (number, list, otherwise), which the recorded answers never show as that word.
export function keyNamesKind(k) {
  return k.split(/\s+/).every((w) => /^(number|text|string|bool|boolean|list|array|map|object|record|tuple|scalar|none|absent|integer|other|otherwise|else|default|or|and)$/.test(w));
}
