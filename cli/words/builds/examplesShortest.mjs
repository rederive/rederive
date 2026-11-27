// The shortest recorded examples a builder is shown first: their places, shortest first, up to half the count allowed and half the room.
export function examplesShortest(lengths, most, chars) {
  const byLength = lengths.map((n, i) => i).sort((a, b) => lengths[a] - lengths[b] || a - b);
  const take = []; let size = 0;
  for (const i of byLength) {
    if (take.length >= Math.ceil(most / 2) || size + lengths[i] > chars / 2) break;
    take.push(i); size += lengths[i];
  }
  return take;
}
