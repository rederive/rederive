// Whether rdv init is refused, only shows its plan, goes ahead and writes, or must first be confirmed by the person.
export function initGate(lang, type, dryRun, yes) {
  const l = !!lang;
  const t = !!type;
  if (l !== t) return 'refuse';
  if (dryRun) return 'plan';
  return l || yes ? 'apply' : 'confirm';
}
