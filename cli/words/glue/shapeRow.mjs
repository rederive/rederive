// One row of rdv glue --shape for a function that fits no shape: what it decides, how many calls it makes, what of the outside it touches, and where it is.
export function shapeRow(decisions, calls, outside, file, line, fn) {
  return `      ${String(decisions).padStart(7)}  ${String(calls).padStart(5)}  ${(outside.slice(0, 2).join(',') || '-').padEnd(8).slice(0, 8)}  ${file}:${line}  ${fn}`;
}
