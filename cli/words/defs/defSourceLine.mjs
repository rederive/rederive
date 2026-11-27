// What rdv defs says of the source a definition cites: unchanged since it was cited, changed, or not fingerprinted yet; none when there is nothing to say.
export function defSourceLine(s) {
  if (s.state === 'same') return `    as of ${s.asOf}: ${s.what} has not changed since it was cited`;
  if (s.state === 'changed') return `    CHANGED SOURCE: ${s.what} is no longer what was cited (cited as of ${s.asOfShort}; it is now ${s.now}). Read it again; if ${s.name} still follows it: rdv defs --restamp ${s.name}`;
  if (s.state === 'unstamped') return `    NO FINGERPRINT: ${s.what} is here and can be fingerprinted. Run: rdv defs --stamp`;
  return null;
}
