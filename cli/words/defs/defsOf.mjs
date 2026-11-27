// A definitions file read: the shapes, pinned values and tables other contracts stand on, each with WHERE IT CAME FROM.
// A definition with no citation is refused. What is not known to come from anywhere is said to be an assumption, by name,
// so that when something built on it goes wrong there is a list of what nobody outside the model ever confirmed.
// A citation may carry AS-OF: the fingerprint of what was cited, as it stood when it was cited (written by rdv defs --stamp).
import { blocksOf } from '../contract/blocksOf.mjs';
const KINDS = ['TYPE', 'PINNED', 'TABLE'];
const CLASSES = ['spec', 'package', 'document', 'decision', 'assumption'];
export function defsOf(text) {
  const defs = [], errors = []; let anchor = null;
  for (const b of blocksOf(text, [...KINDS, 'ANCHOR', 'NOTE'])) {
    if (b.name === '' || b.name === 'NOTE') continue;
    const first = b.lines[0].replace(/^[A-Z]+[ \t:]*/, '');
    if (b.name === 'ANCHOR') { anchor = [first, ...b.lines.slice(1).map((l) => l.trim())].join(' ').replace(/\s+/g, ' ').trim(); continue; }
    if (!KINDS.includes(b.name)) { errors.push(`not a definition: ${b.lines[0]}`); continue; }   // a loose line, and a rule line (R1 …): neither belongs in a definitions file
    const rest = b.lines.slice(1).map((l) => l.trim()); const cites = rest.filter((l) => /^CITED(\s|$)/.test(l)); const asOfs = rest.filter((l) => /^AS-OF(\s|$)/.test(l)); const body = rest.filter((l) => !/^(CITED|AS-OF)(\s|$)/.test(l));
    const name = first.match(/^[A-Za-z_][A-Za-z0-9_]*/)?.[0] ?? null;
    if (name === null) { errors.push(`a ${b.name} with no name: ${b.lines[0]}`); continue; }
    if (defs.some((d) => d.name === name)) { errors.push(`${name} is defined twice`); continue; }
    if (cites.length === 0) { errors.push(`${name} has no CITED line. Say where it comes from: CITED <${CLASSES.join(' | ')}> <where>`); continue; }
    if (cites.length > 1) { errors.push(`${name} has ${cites.length} CITED lines. A definition has one source`); continue; }
    const m = cites[0].match(/^CITED\s+(\S+)\s*(.*)$/); const cls = m?.[1] ?? '', where = (m?.[2] ?? '').replace(/\s+/g, ' ').trim();
    if (!CLASSES.includes(cls)) { errors.push(`${name} is cited as "${cls}", which is not a kind of source. One of: ${CLASSES.join(', ')}`); continue; }
    if (where === '') { errors.push(`${name} is cited as ${cls} with nothing after it. Say which ${cls}`); continue; }
    if (asOfs.length > 1) { errors.push(`${name} has ${asOfs.length} AS-OF lines. A citation has one fingerprint`); continue; }
    const asOf = asOfs.length ? asOfs[0].replace(/^AS-OF\s*/, '').replace(/\s+/g, ' ').trim() : null;
    if (asOf === '') { errors.push(`${name} has an AS-OF line with nothing on it. rdv defs --stamp writes it`); continue; }
    defs.push({ kind: b.name, name, lines: b.name === 'TABLE' ? [first, ...body] : [[first, ...body].join(' ').replace(/\s+/g, ' ').trim()], cite: { class: cls, where, asOf } });
  }
  return { anchor, defs, errors };
}
