// What running a claimed difference's case shows when the differ wrote no answer for it: the code's answer is set beside what the
// word's independent builds answer on the same input. The builds were made from the contract alone, so where they answer alike they
// say what the contract says there; where they do not, the contract leaves the case open. Fewer than two builds judge nothing.
const says = (r) => (r.threw ? `refuses (${r.said})` : `answers ${r.said}`);
export function buildsCaseVerdict(c) {
  const n = c.builds.length;
  if (n < 2) return { judged: 'unjudged', text: null, same: null };
  const head = `${c.text} Run on ${c.input}, the code ${says(c)}`;
  if (c.split) return { judged: 'split', text: `${head}; the ${n} independent builds, made from the contract alone, do not answer alike (${c.builds.map((b) => `builder ${b.i} ${says(b)}`).join('; ')}), so the contract does not settle this case.`, same: false };
  return c.withCode
    ? { judged: 'agrees', text: `${head}, as the ${n} independent builds do on this input (they were made from the contract alone and answer alike). No answer written out from the contract was checked.`, same: true }
    : { judged: 'differs', text: `${head}; each of the ${n} independent builds, made from the contract alone, ${says(c.builds[0])}.`, same: false };
}
