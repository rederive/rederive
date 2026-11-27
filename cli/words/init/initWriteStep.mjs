// What rdv init does about one file it wants in place, and the line it reports for it.
export function initWriteStep(w) {
  const tag = w.label ? ` [${w.label}]` : '';
  if (w.skipIfExists && w.exists) return { write: false, line: `  = ${w.rel} (exists, left alone)` };
  if (w.same) return { write: false, line: `  = ${w.rel} (unchanged)${tag}` };
  return { write: true, line: `  ${w.exists ? '~' : '+'} ${w.rel}${tag}` };
}
