// The steps rdv glue --shape takes once every function is judged: the JSON, or the summary, the functions that do not fit, what could not be read and the legend; it ends in failure while any function does not fit.
export function shapePlan(f) {
  const exit = f.misfits > 0 ? 'exitMisfits' : 'exitOk';
  if (f.json) return ['printJson', exit];
  return ['saySummary', 'sayMisfits', ...(f.unread > 0 ? ['sayUnread'] : []), 'sayLegend', exit];
}
