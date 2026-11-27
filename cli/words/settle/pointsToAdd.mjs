// Which of the texts raised about a word become new points. A question already on record is not kept twice. A report that the builds
// split on an input is different: it is evidence about ONE adversarial pass, and that pass is judged by counting its own reports, so
// it is kept even when an earlier pass reported the same input. Dropping it made the later pass come up short, and it could never
// count as survived.
const SPLIT = 'Builds that followed the same rules give different answers for ';
export function pointsToAdd(points, from, texts) {
  const out = [];
  for (const t of texts) {
    const text = t.replace(/^\s*(Q?\d+[.):]|[-*])\s+/, '').trim(); const low = text.toLowerCase();
    if (!text || out.some((o) => o.toLowerCase() === low)) continue;
    const rivals = text.startsWith(SPLIT) ? points.filter((p) => p.from === from) : points;
    if (!rivals.some((p) => p.text.toLowerCase() === low)) out.push(text);
  }
  return out;
}
