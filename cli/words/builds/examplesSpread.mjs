// The rest of the examples a builder is shown: after the shortest, ones spread evenly over the longer answers, then any that still fit; the places of all that are shown, in their own order.
export function examplesSpread(lengths, first, most, chars) {
  const byLength = lengths.map((n, i) => i).sort((a, b) => lengths[a] - lengths[b] || a - b);
  const take = [...first]; let size = first.reduce((n, i) => n + lengths[i], 0);
  const rest = byLength.slice(first.length); const step = Math.max(1, Math.floor(rest.length / Math.max(1, most - first.length)));
  for (let k = step - 1; k < rest.length && take.length < most; k += step) { const i = rest[k]; if (size + lengths[i] > chars) continue; take.push(i); size += lengths[i]; }
  for (const i of rest) { if (take.length >= most) break; if (take.includes(i) || size + lengths[i] > chars) continue; take.push(i); size += lengths[i]; }
  return take.sort((a, b) => a - b);
}
