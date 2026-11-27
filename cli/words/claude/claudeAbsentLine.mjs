// What rdv claude says about the optional tools it did not find; none when it found them all.
export function claudeAbsentLine(absent) {
  if (!absent.length) return null;
  const what = { 'sir-factory': 'the v0.5 unit loop' };
  const many = absent.length > 1;
  return `rdv claude: ${absent.join(' and ')} not found — optional (${absent.map((t) => (Object.hasOwn(what, t) ? what[t] : '')).join(' / ')} ${many ? 'stay' : 'stays'} inactive${absent.includes('sir-factory') ? '; npm i -D sir-factory@^0.4.0' : ''}); rdv check, init and doctor work without ${many ? 'them' : 'it'}.`;
}
