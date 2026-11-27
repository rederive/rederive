// One row of rdv glue for a function outside the held words: what it decides and calculates, where it is, and whether it needs Flutter.
export function glueRow(decisions, calculations, file, line, fn, flutter) {
  return `  ${String(decisions).padStart(7)}  ${String(calculations).padStart(10)}  ${file}:${line}  ${fn}${flutter ? '   [needs Flutter]' : ''}`;
}
