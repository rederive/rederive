// One builder's line in the report of a graded build: it wrote nothing, it is not a composition, it does not load, or how
// many visible and held-back answers it matched, marked MISSES when it did not match them all.
export function builderLine(f) {
  const how = f.missing ? 'wrote nothing' : f.refused ? `is not a composition and was not run: ${f.refused}` : f.broken ? `does not load (${f.broken})`
    : `visible ${f.visiblePass}/${f.visibleOf}, held back ${f.heldPass}/${f.heldOf}${f.exact ? '' : '   MISSES'}`;
  return `  builder ${f.i}: ${how}`;
}
