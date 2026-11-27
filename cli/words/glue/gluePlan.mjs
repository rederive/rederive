// The steps rdv glue takes once the project is read: what the project counts as stated by a stand-in, then the JSON, or nothing found, or the summary, the rows and the notes.
export function gluePlan(f) {
  const pre = ['warnStandIns', ...(f.standIns > 0 ? ['sayStandIns'] : [])];
  if (f.json) return [...pre, 'printJson'];
  if (f.glue === 0) return [...pre, 'sayNone'];
  return [...pre, 'saySummary', 'sayHeader', 'sayRows', 'sayMore', ...(f.unread > 0 ? ['sayUnread'] : []), 'sayFlutter', 'sayLegend'];
}
