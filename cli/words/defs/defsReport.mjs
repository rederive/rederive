// What rdv defs prints once the definitions are read, as an ordered list of steps: nothing declared, or each definition, the counts, and what is assumed or has moved.
export function defsReport(f) {
  if (f.defs === 0) return ['sayNone', 'exitByErrors'];
  return ['sayEach', 'sayCounts', ...(f.assumed > 0 ? ['sayAssumed'] : []), ...(f.moved > 0 ? ['sayMoved'] : []), 'exitByFindings'];
}
