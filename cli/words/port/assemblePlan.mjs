// The steps rdv assemble takes once the graded words are gathered: refuse when there are none or the folder holds someone else's files, else clear what it assembled before, build, and report.
export function assemblePlan(f) {
  if (f.words === 0) return ['refuseNothing'];
  if (f.outFiles > 0 && !f.manifest) return ['refuseForeign'];
  return [...(f.manifest ? ['clearOld'] : []), 'build', 'writeManifest', 'sayPackage', ...(f.left > 0 ? ['sayLeft'] : []), 'sayCheckHint', 'exitByBuild'];
}
