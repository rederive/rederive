// The part of a receipt that says where a word's answers come from, which other languages it is ported to, and whether its
// inputs were real calls seen inside another word.
const brief = (t, n) => { const cp = Array.from(t); return cp.length > n ? cp.slice(0, n - 1).join('') + '…' : t; };
export function receiptEvidence(f) {
  const out = [];
  if (f.sources.length && f.tagged) {
    out.push('  Where its answers come from:');
    for (const m of f.sources) if (m.n > 0) out.push(`     [${m.id}] ${String(m.n).padStart(4)}  ${m.words}: ${brief(m.cite ?? '', 90)}${m.afterBuild ? ' (added after it was built)' : ''}   ${m.at}`);
  }
  for (const p of f.ports) out.push(p.verified ? `  Ported:  ${p.lang}. ${p.agreed} of ${p.builders} independent builds from the contract alone compile and match all ${p.heldBack} held-back answers (${p.at}).` : `  Ported:  ${p.lang}, not verified (${p.at}).`);
  if (f.from !== null) out.push(`  Inputs:  ${f.from.calls} real call(s) seen while running ${f.from.word} over its own recorded inputs${f.from.added ? `, plus ${f.from.added} added by hand` : ''}.`);
  return out;
}
