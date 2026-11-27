// THE RULINGS A PERSON PASTED BACK FROM THE REVIEW PAGE, READ AND CHECKED. Declaring a word working as expected is the one thing
// only a person does; the page puts each word and its evidence in front of them, and what they paste back is the act. This reads
// that text against what the project holds NOW: a ruling on a word that has changed since the page was built is refused, as is
// one on a word that has not earned it, one ruled twice, and a refusal with no reason. Anything refused means nothing is recorded.
const RULING = /^(ACCEPTED|NOT RULED|NOT ACCEPTED) (\S+) @([^\s:]+)(.*)$/;
export function acceptRulings(text, words) {
  const out = { by: null, accepted: [], notAccepted: [], notRuled: [], already: [], refused: [] };
  const trim = (s) => s.replace(/^[ \t]+|[ \t]+$/g, '');
  const lines = text.split('\n').map((l, i) => ({ n: i + 1, line: trim(l.endsWith('\r') ? l.slice(0, -1) : l) })).filter((l) => l.line !== '');
  const seen = []; let headed = false, rulings = 0;
  if (lines.length === 0) out.refused.push('the text does not begin with the heading of a review page (rdv accept rulings by: <name>)');
  lines.forEach((l, k) => {
    if (k === 0) { const h = l.line.startsWith('rdv accept rulings by:') ? l.line.slice('rdv accept rulings by:'.length) : null;
      if (h !== null) { headed = true; const who = trim(h); if (who === '') out.refused.push('the heading names nobody: a declaration is made by a named person'); else out.by = who; return; }
      out.refused.push('the text does not begin with the heading of a review page (rdv accept rulings by: <name>)'); }
    const m = l.line.match(RULING); const kind = m?.[1]; const rest = m?.[4] ?? '';
    const well = m && (kind === 'NOT ACCEPTED' ? rest.startsWith(':') : rest === '');
    if (!well) { out.refused.push(`line ${l.n} is not a ruling: ${l.line}`); return; }
    rulings++; const name = m[2], stamp = m[3];
    if (seen.includes(name)) { out.refused.push(`${name} is ruled on twice`); return; } seen.push(name);
    const w = words.find((x) => x.name === name);
    if (!w) { out.refused.push(`${name} is not a word this project holds`); return; }
    if (w.stamp !== stamp) { out.refused.push(`${name} has changed since the page was built (it stood at ${stamp}, and stands at ${w.stamp}): build the page again`); return; }
    if (kind === 'NOT RULED') { out.notRuled.push(name); return; }
    if (kind === 'NOT ACCEPTED') { const why = trim(rest.slice(1)); if (why === '') out.refused.push(`${name} is not accepted, and no reason is given`); else out.notAccepted.push({ name, why }); return; }
    if (w.standing === 'ACCEPTED') out.already.push(name);
    else if (w.standing === 'CANDIDATE' || w.standing === 'VERIFIED') out.accepted.push({ name, line: l.line });
    else out.refused.push(`${name} cannot be declared working as expected: it stands as ${w.standing}`);
  });
  if (headed && rulings === 0) out.refused.push('the text holds no rulings');
  return out;
}
