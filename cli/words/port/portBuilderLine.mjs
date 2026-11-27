// What rdv says of one builder's work when a port is graded: nothing written, does not build, or its scores.
export function portBuilderLine(i, b) {
  if (b.missing) return `  builder ${i}: wrote nothing`;
  if (b.broken !== null) return `  builder ${i}: does not build (${b.broken})`;
  return `  builder ${i}: visible ${b.visible}, held back ${b.heldBack}${b.exact ? '' : '   MISSES'}`;
}
