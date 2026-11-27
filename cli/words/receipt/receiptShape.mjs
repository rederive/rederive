// The part of a receipt that says what a word is for, what it takes and gives, and what is special about how it is held.
const brief = (t, n) => { const cp = Array.from(t); return cp.length > n ? cp.slice(0, n - 1).join('') + '…' : t; };
export function receiptShape(f) {
  const out = [];
  for (const w of f.what) out.push(`  What it is for (a note, not tested): ${w}`);
  if (f.what.length === 0 && f.firstRule !== null) out.push(`  What it is for (a note, not tested): ${f.firstRule.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? f.firstRule}`);
  out.push(`  Takes:   ${f.takes.length ? f.takes.map((a) => `${a.rest ? '...' : ''}${a.name} (${a.words})`).join(', ') : 'nothing'}`);
  out.push(`  Gives:   ${f.gives}`);
  if (f.types.length) {
    out.push(`  Types:   ${f.types.map((t) => t.name).join(', ')}, declared under defs/. A change to one stops this word until it is recorded again.`);
    for (const t of f.types) out.push(`    ${t.name} comes from: ${t.class}, ${brief(t.where, 120)}`);
    const assumed = f.types.filter((t) => t.class === 'assumption').map((t) => t.name);
    if (assumed.length) out.push(`    Assumed, and confirmed by nobody outside the model: ${assumed.join(', ')}.`);
  }
  if (f.outside.length) out.push(`  Outside its types: ${f.outside.reduce((n, o) => n + o.n, 0)}${f.outside.length === 4 ? ' or more' : ''} recorded call(s) do not fit the signature and are held for JavaScript only (${f.outside.slice(0, 2).map((o) => `${o.n}: ${brief(o.why, 70)}`).join('; ')}).`);
  if (f.clock !== null) out.push(`  Reads the clock: held with the clock frozen at ${f.clock}. Other times are not recorded.`);
  if (f.state !== null) out.push(`  Changes ${f.state.arg} in place: each recorded answer holds what it returns and what ${f.state.arg} looks like afterwards.`);
  if (f.seams.length) out.push(`  Dates:   ${f.seams.join(' and ')} values go in and come out as instants (ISO text). Recorded in the UTC time zone; other zones are not recorded.`);
  return out;
}
