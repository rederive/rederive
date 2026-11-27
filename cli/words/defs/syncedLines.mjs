// The lines of a rules file with its out-of-step shared tables brought in step: under each such table's first line, the rows it had are replaced by the rows declared for it.
export function syncedLines(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i].text);
    if (lines[i].rows === null) continue;
    let j = i + 1; while (j < lines.length && lines[j].row) j++;
    for (const r of lines[i].rows) out.push(`  ${r}`);
    i = j - 1;
  }
  return out;
}
