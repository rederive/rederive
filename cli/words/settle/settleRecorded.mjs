// Whether a file of answers to open points is recorded whole, in part or not at all, given how many answers it holds and
// what was wrong with each one that cannot stand. One answer that cannot stand does not undo the others: every answer that
// can stand is recorded, and each that cannot is named with its point and the reason. With nothing that can stand, nothing
// is recorded.
export function settleRecorded(rows, bad) {
  if (bad.length === 0) return { record: true, exit: 0, says: [] };
  if (bad.length >= rows) return { record: false, exit: 1, says: [`Nothing was recorded. ${bad.length} answer(s) cannot stand:`, ...bad.slice(0, 20).map((b) => `  point ${b}`)] };
  return { record: true, exit: 1, says: [`${bad.length} answer(s) were NOT recorded, because they cannot stand as written; the other ${rows - bad.length} were recorded. Put these right and record them again:`, ...bad.map((b) => `  point ${b}`)] };
}
