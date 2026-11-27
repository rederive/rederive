// Every way of taking one value from each of several lists, as rows, the last list changing fastest. null when there would be
// more rows than the cap allows: the rows are counted before any is made.
export function cartesian(lists, cap) {
  if (lists.some((l) => l.length === 0)) return [];
  let n = 1; for (const l of lists) { n *= l.length; if (n > cap) return null; }
  let rows = [[]]; for (const l of lists) rows = rows.flatMap((row) => l.map((v) => [...row, v]));
  return rows;
}
