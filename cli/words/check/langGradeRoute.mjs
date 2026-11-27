// How rdv check grades one language variant of a unit, or why it refuses to.
export function langGradeRoute(f) {
  if (f.carried) return { route: 'refuse', note: `carried data in lang:${f.lang} is not supported by this rdv yet` };
  if (!f.hasSrc) return { route: 'spec-only', note: null };
  if (f.canonical) return { route: 'canonical', note: null };
  if (f.lang === 'rust') return { route: 'refuse', note: `lang:rust needs a ${f.canonicalName} oracle; ${f.oracle} is legacy` };
  if (f.lang === 'js') return { route: 'js', note: null };
  return { route: f.lang === 'ts' ? 'ts' : 'unharnessed', note: null };
}
