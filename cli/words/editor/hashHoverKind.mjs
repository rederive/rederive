// Which hash the cursor rests on, for the editor's hover: a language file's binding, a contract's test-file fingerprint, some other SHA-256, or no hash at all.
export function hashHoverKind(word, holder, role) {
  if (!/^[0-9a-f]{64}$/.test(word)) return null;
  if (holder === 'PRIMARY-SHA256' && role === 'language') return 'binding';
  return holder === 'ORACLE' ? 'oracle' : 'hash';
}
