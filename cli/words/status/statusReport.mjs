// What rdv status prints once everything is graded, as an ordered list of steps: a refusal when nothing is held under the path asked for, otherwise every section in order.
export function statusReport(f) {
  if (f.under !== null && f.held === 0) return ['refuseUnder'];
  return ['sayHeld', 'sayStops', 'sayRows', 'sayRungs', ...(f.need !== null ? ['sayReady'] : []), 'sayDebt', 'sayComposed', 'sayGlue', 'sayShape', 'sayVerifier', 'sayLegend', 'exitByStanding'];
}
