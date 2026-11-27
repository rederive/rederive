// The part of a receipt that shows the contract: its rules, what it is anchored to, its debt, the points raised about it,
// and its exact definitions, tables, invariants and scope.
const brief = (t, n) => { const cp = Array.from(t); return cp.length > n ? cp.slice(0, n - 1).join('') + '…' : t; };
export function receiptRules(f) {
  const out = [];
  if (f.rules.length) { out.push(f.tested ? '  Rules (tested):' : '  Rules (written; no build has been tested against them yet):'); for (const r of f.rules) out.push(`    ${r.label}: ${r.text}`); }
  if (f.selfAnchored) out.push('  Anchor:  its own contract only. No spec, package or real answers from outside are named, so nothing outside the model says these rules are right.');
  if (f.debt.length) { out.push(`  Contract debt (${f.debt.length}), to clear before it is hardened:`); for (const d of f.debt) out.push(`    - ${d}`); }
  if (f.pointsLine !== '') out.push(`  Points:  ${f.pointsLine}`);
  for (const q of f.forPerson.slice(0, 8)) out.push(`    for the person, ${q.id}: ${brief(q.answer, 200)}`);
  for (const [title, items] of [['Exact definitions', f.pins], ['Tables', f.tables], ['Should always hold', f.holds], ['In and out of scope', f.scope]]) {
    if (items.length) { out.push(`  ${title}:`); for (const it of items) out.push(`    ${brief(it, 200)}`); }
  }
  return out;
}
