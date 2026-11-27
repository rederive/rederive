// The rest of rdv check's line for a language variant: its type check, a note, the vectors narrowed out, and the first answer it missed.
export function langExtraSegs(x) {
  const segs = [];
  if (x.typeCheck !== null) segs.push({ tone: 'plain', text: '   ' }, { tone: x.typeCheck.ok ? 'good' : 'bad', text: x.typeCheck.report });
  if (x.note) segs.push({ tone: 'plain', text: '   ' }, { tone: 'bad', text: x.note });
  if (x.narrowed !== 0) segs.push({ tone: 'dim', text: `   ${x.narrowed} vector(s) narrowed (outside lang:${x.lang}'s envelope)` });
  if (x.firstMiss !== null) segs.push({ tone: 'bad', text: `\n       first miss (${x.firstMiss.args}) expected ${x.firstMiss.expected} got ${x.firstMiss.got}` });
  return segs;
}
