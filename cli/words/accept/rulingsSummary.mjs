// What is said back when a person's rulings have been recorded: who ruled, where the text is kept, and what became of each word.
export function rulingsSummary(by, keptAs, accepted, already, notAccepted, notRuled) {
  const out = [`Rulings by ${by}, kept as given in ${keptAs}.`];
  if (accepted.length) out.push('', `Declared working as expected, and their rules locked (${accepted.length}): ${accepted.join(', ')}`);
  if (already.length) out.push('', `Already declared (${already.length}): ${already.join(', ')}`);
  if (notAccepted.length) out.push('', `NOT accepted (${notAccepted.length}). These are the person's words, and they are the brief for what to change; do not paraphrase them:`, ...notAccepted.map((n) => `  ${n.name}: ${n.why}`));
  if (notRuled.length) out.push('', `Not ruled on (${notRuled.length}): ${notRuled.join(', ')}`);
  return out.join('\n');
}
