// What one row of a settle answers file names as the line that settles a point: the whole of "by" trimmed, its first word,
// its second word, and whether the first word is a label a contract line can have.
const LABELS = ['ENVELOPE', 'SCOPE', 'INVARIANT', 'TABLE', 'PINNED', 'OUT-OF-DOMAIN', 'UNGUARDED-PRECONDITION', 'DESCRIPTION', 'SIG', 'ORACLE-CLASS'];
export function settleBy(r) {
  const by = String(r?.by ?? '').trim(); const parts = by.split(/\s+/); const head = parts[0];
  return { by, head, word: parts[1] ?? null, label: /^R\d+$/.test(head) || LABELS.includes(head) };
}
