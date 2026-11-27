// The start of rdv check's line for a language variant: the rung it earned, what the bundle claims, and its binding to the primary contract.
export function rungSegs(rung, tone, note, bindingOk, bindingReport) {
  const segs = [{ tone: 'plain', text: '     ' }, { tone: 'dim', text: 'rung' }, { tone: 'plain', text: ' ' }, { tone, text: rung }];
  if (note) segs.push({ tone: 'dim', text: note });
  segs.push({ tone: 'plain', text: '   binding ' }, { tone: bindingOk ? 'good' : 'bad', text: bindingReport });
  return segs;
}
