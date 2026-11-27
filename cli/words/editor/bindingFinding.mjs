// What the editor underlines in a language file whose binding to its contract is not in order: the code, the line, the words, and whether a re-bind can be offered.
export function bindingFinding(b) {
  if (b.status === 'no-primary') return { code: 'E_NO_PRIMARY', line: 0, message: `no primary: ${b.unit}.sir is not beside this file`, rebind: false };
  if (b.status === 'unbound') return { code: 'E_UNBOUND', line: b.langLine ?? 0, message: 'no PRIMARY-SHA256 binding: a language file names the primary it was written against', rebind: true };
  if (b.status === 'stale') return { code: 'E_STALE_BINDING', line: b.shaLine, message: `STALE — bound to ${b.bound}, the primary is now ${b.primary}: review this file against the primary, then re-bind`, rebind: true };
  if (b.status === 'legacy') return { code: 'E_LEGACY_BINDING', line: b.shaLine, message: 'LEGACY BINDING — bound to the pre-2026-10-26 print hash, which does not cover every character of the primary: re-bind', rebind: true };
  return null;
}
