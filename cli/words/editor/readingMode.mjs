// How strictly the editor reads a SIR file: as asked, and when nothing is asked, strictly for a v0.5 family and as legacy for a lone file.
export function readingMode(asked, family) {
  if (asked === 'strict' || asked === 'legacy') return asked;
  return family ? 'strict' : 'legacy';
}
