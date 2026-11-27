// The review's annotations about a changed contract as a whole: one for each part that now contradicts what it cites, and one when language files were left on the old contract.
export function contractFindings(f) {
  const cited = f.citations.map((text) => (f.firstLine === null ? { level: 'error', path: f.path, title: `${f.unit}: contradicts its own citation`, message: text }
    : { level: 'error', path: f.path, line: f.firstLine, title: `${f.unit}: contradicts its own citation`, message: text }));
  if (!f.stale.length) return cited;
  return [...cited, { level: 'warning', path: f.path, title: `${f.unit}: language files left on the old contract`, message: `${f.stale.join(', ')} still bound to the old version (STALE): rdv check refuses them until re-bound.` }];
}
