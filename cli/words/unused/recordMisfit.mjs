// Why a value is not a record of its type, or none when it fits: a record is exact, with every declared field and no other.
export function recordMisfit(declared, own, shown) {
  const missing = declared.filter((name) => !own.includes(name));
  if (missing.length) return `record is missing ${missing.join(', ')}`;
  const extra = shown.filter((k) => !declared.includes(k));
  if (extra.length) return `record has ${extra.join(', ')}, which its type does not declare`;
  return null;
}
