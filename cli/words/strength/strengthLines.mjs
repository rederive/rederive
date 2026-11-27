// What a receipt says about how well a word's recorded answers catch deliberate breaks to its code.
const brief = (t, n) => { const cp = Array.from(t); return cp.length > n ? cp.slice(0, n - 1).join('') + '…' : t; };
export function strengthLines(s, name) {
  if (s === null) return [`  Strength: not measured since the code last changed (rdv show ${name} measures it).`];
  if (s.total === 0) return ['  Strength: nothing in its body to break (it only calls other things).'];
  const out = [`  Strength: catches ${s.caught} of ${s.total} deliberate breaks${s.hung ? ` (${s.hung} by never finishing)` : ''}.`];
  for (const x of s.missed) out.push(`      slips past, line ${x.line}: ${x.what}    ${brief(x.text, 80)}`);
  if (s.missed.length) out.push(`      To close these, give it inputs that make those lines matter: rdv lock ${name} --inputs <file>. One that truly makes no difference is not worth chasing.`);
  return out;
}
