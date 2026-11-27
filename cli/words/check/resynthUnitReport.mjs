// What rdv resynth --apply reports for one unit once its emissions are graded, and whether a rebuild is applied: only on a quorum.
export function resynthUnitReport(f) {
  if (!f.graded.length) return { lines: [[{ tone: 'bad', text: `  ${f.name}: no emissions in ${f.dir} — run prepare + spawn the workers first` }]], apply: false };
  const scores = [{ tone: 'plain', text: '  ' }, { tone: 'bold', text: f.name }, { tone: 'plain', text: ': ' }];
  for (const [i, g] of f.graded.entries()) scores.push({ tone: 'plain', text: `${i ? '  ' : ''}${g.file.replace('.ts', '')} ` }, { tone: g.full ? 'good' : 'bad', text: `${g.pass}/${g.total}` });
  if (f.hasQuorum) return { lines: [scores], apply: true };
  return { lines: [scores, [{ tone: 'bad', text: `     NO-QUORUM (${f.fullCount}/${f.graded.length} full) — not applied. Add coverage or escalate the worker tier.` }]], apply: false };
}
