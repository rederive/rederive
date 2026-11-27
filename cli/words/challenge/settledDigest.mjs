// What an adversary is told has already been answered about a word, so that it is not asked again. A point settled by a rule is left
// out: the rule is in the contract the adversary is given. What is left is what the contract does not show: an input set outside it.
export function settledDigest(points, most) {
  const out = [];
  for (const p of points) {
    if (p.by === null || p.answer === null || /^R[0-9]+$/.test(p.by)) continue;
    const line = `${p.by}: ${p.answer}`;
    if (!out.includes(line)) out.push(line);
  }
  return out.slice(0, Math.max(0, most));
}
