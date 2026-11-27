// What an author's rules file says, read out of its blocks: the rules in order, the SIG as written, the description, the
// envelope, the fidelity and anchor, and every other directive it carries. Lines the tool itself stamps are not the author's
// and are left out, so stamping a file and reading it again gives the same answer.
import { blocksOf } from './blocksOf.mjs';
const TOOL_OWNED = ['UNIT', 'KIND', 'STATE', 'ORACLE', 'ORACLE-CLASS', 'BEHAVIOR', 'PROVENANCE', 'TYPE'];
const TOOL_NOTE = /^NOTE (?:built:|rules written;|declared working as expected|a lock:)/;
const TOOL_ENVELOPE = /^\s+Recorded with /;
const SELF_ANCHOR = /its own code is the only authority named$/;
const bodyOf = (b) => [b.lines[0].replace(/^[A-Z][A-Z0-9-]*[ \t:]*/, ''), ...b.lines.slice(1).filter((l) => !TOOL_ENVELOPE.test(l)).map((l) => l.trim())];
const flat = (b) => bodyOf(b).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
export function rulesDoc(text, directives) {
  const doc = { rules: [], sig: null, description: null, envelope: null, fidelity: null, anchor: null, dirs: [] };
  for (const b of blocksOf(text, directives)) {
    if (!b.name || TOOL_OWNED.includes(b.name) || (b.name === 'NOTE' && TOOL_NOTE.test(b.lines[0]))) continue;
    if (b.name === 'LOOSE') { const t = [b.lines[0].replace(/^(?:\d+[.)]|[-*])\s+/, ''), ...b.lines.slice(1).map((l) => l.trim())].join(' ').replace(/\s+/g, ' ').trim(); if (t) doc.rules.push(t); }
    else if (/^R\d+$/.test(b.name)) { const t = flat(b); if (t) doc.rules.push(t); }
    else if (b.name === 'SIG') doc.sig = flat(b);
    else if (b.name === 'DESCRIPTION') doc.description = flat(b);
    else if (b.name === 'ENVELOPE') doc.envelope = flat(b);
    else if (b.name === 'FIDELITY') doc.fidelity = flat(b);
    else if (b.name === 'ANCHOR') { const t = flat(b); if (!SELF_ANCHOR.test(t)) doc.anchor = t; }
    else doc.dirs.push({ name: b.name, lines: b.name === 'TABLE' ? bodyOf(b).filter(Boolean) : [flat(b)] });
  }
  if (!doc.anchor && doc.fidelity === 'package') doc.fidelity = null;   // the tool's own default pair is nobody's statement
  return doc;
}
