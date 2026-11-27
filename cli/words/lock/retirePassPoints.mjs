// When a word's adversarial passes are set aside (it was built again, or its rules changed), passes are numbered from 1 again. The
// points the earlier passes raised stay on the record, and used to keep the label of a pass number the next build would use again:
// the splits of the old pass 1 were then counted against the new pass 1, which could never come out even. Each such point is
// marked as coming from an earlier build.
export function retirePassPoints(points) {
  return points.map((p) => (/^adversary, pass [0-9]+$/.test(p.from) ? { ...p, from: `${p.from}, of an earlier build` } : p));
}
