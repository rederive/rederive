// rdv check's line about a variant's carried data: attested or not, and for each file whether its hash and its authority hold. Nothing when it carries none.
export function carriedSegs(ok, report) {
  if (!report.length) return [];
  const segs = [{ tone: 'plain', text: '     carried-data ' }, ok ? { tone: 'good', text: 'attested' } : { tone: 'bad', text: 'UNVERIFIED' }, { tone: 'plain', text: '  ' }];
  for (const c of report) {
    segs.push({ tone: 'plain', text: ` ${c.file} [hash:` }, c.hashOk ? { tone: 'plain', text: 'ok' } : { tone: 'bad', text: 'BAD' });
    segs.push({ tone: 'plain', text: ' authority:' }, c.authOk ? { tone: 'plain', text: 'ok' } : { tone: 'bad', text: c.attested ? 'FAIL' : 'none' }, { tone: 'plain', text: ']' });
  }
  return segs;
}
