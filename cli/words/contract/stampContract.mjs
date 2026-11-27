// The author's rules file with the tool's lines stamped in: the text that is the unit's contract. The author's words are kept
// as written; the tool owns the lines that state facts only it knows (the unit, its kind, the types, the fingerprint of the
// recorded answers, where it was recorded from) and replaces those every time.
import { blocksOf } from './blocksOf.mjs';
const TOOL_NOTE = /^NOTE (?:built:|rules written;|declared working as expected|a lock:)/;
const TOOL_ENVELOPE = /^\s+Recorded with /;
const one = (t) => t.replace(/\s+/g, ' ').replace(/(^|\s)#(?=\s|$)/g, '$1No.').trim();
export function stampContract(text, directives, f) {
  const bs = blocksOf(text, directives).filter((b) => !['UNIT', 'KIND', 'STATE', 'ORACLE', 'BEHAVIOR', 'TYPE'].includes(b.name) && !(b.name === 'NOTE' && TOOL_NOTE.test(b.lines[0])));
  let n = bs.reduce((m, b) => (/^R\d+$/.test(b.name) ? Math.max(m, Number(b.name.slice(1))) : m), 0);
  for (const b of bs) if (/^R\d+$/.test(b.name)) b.lines[0] = b.lines[0].replace(/^(R\d+)\s*[:.)]\s*/, '$1 ');
  for (const b of bs) if (b.name === 'LOOSE') { b.name = `R${++n}`; b.lines[0] = `${b.name} ${b.lines[0].replace(/^(?:\d+[.)]|[-*])\s+/, '')}`; }
  const has = (name) => bs.some((b) => b.name === name);
  const shown = f.sigShown ?? f.sigText; const typeLines = f.types.map((t) => `TYPE ${t}`);
  for (const b of bs) {
    if (b.name === 'SIG') b.lines = [...typeLines, `SIG ${shown}`];
    if (b.name === 'ENVELOPE') { b.lines = b.lines.filter((l) => !TOOL_ENVELOPE.test(l)); if (f.envelope) b.lines.push(`  Recorded with ${one(f.envelope)}`); }
  }
  const head = [`UNIT ${f.unit}`, `KIND ${f.kind}`, ...(has('FIDELITY') ? [] : ['FIDELITY package']), ...(has('ANCHOR') ? [] : [`ANCHOR ${one(f.anchor)}`]), ...(has('ORACLE-CLASS') ? [] : ['ORACLE-CLASS deterministic']),
    ...(has('SIG') ? [] : [...typeLines, `SIG ${shown}`]), ...(has('ENVELOPE') || !f.envelope ? [] : [`ENVELOPE Recorded with ${one(f.envelope)}`]), ...(has('DESCRIPTION') || !f.description ? [] : [`DESCRIPTION ${one(f.description)}`])];
  if (f.stateArg) { const at = bs.findIndex((b) => b.name === 'SIG'); if (at >= 0) bs.splice(at + 1, 0, { name: 'STATE', lines: [`STATE mutates ${f.stateArg}`] }); else head.push(`STATE mutates ${f.stateArg}`); }
  const first = bs.findIndex((b) => /^R\d+$/.test(b.name) || b.name === 'TABLE'); if (first >= 0) bs.splice(first, 0, { name: 'BEHAVIOR', lines: ['BEHAVIOR'] });
  while (bs.length && bs.at(-1).name === '') bs.pop();
  while (bs.length && bs[0].name === '') bs.shift();
  const tail = [f.oracleLine, ...f.notes, ...(has('PROVENANCE') ? [] : [`PROVENANCE ${one(f.provenance)}`])];
  return [...head, ...bs.flatMap((b) => b.lines), ...tail].join('\n') + '\n';
}
