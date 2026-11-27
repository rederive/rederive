// Every rule a line names: `R2`, and each rule inside a range (`R1-R4`, `R1–R4`, `R1-4`), with the span of the line that names it.
export function ruleRefs(line) {
  const out = [];
  for (const m of line.matchAll(/\bR(\d+)(?:\s*[-–]\s*R?(\d+))?\b/g)) {
    const a = +m[1], b = m[2] !== undefined ? +m[2] : a; const span = { start: m.index, end: m.index + m[0].length };
    if (b >= a && b - a < 200) for (let n = a; n <= b; n++) out.push({ name: `R${n}`, ...span, single: a === b }); else out.push({ name: `R${a}`, ...span, single: true });
  }
  return out;
}
