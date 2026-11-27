// A contract file as blocks: a directive or rule line and the indented lines under it. A line that starts with neither a
// rule number nor a known directive is LOOSE (in an authored rules file, a rule written as a plain sentence).
export function blocksOf(text, directives) {
  const out = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) { out.push({ name: '', lines: [''] }); continue; }
    if (/^[ \t]/.test(line) && out.length && out.at(-1).name !== '') { out.at(-1).lines.push(line); continue; }
    const w = line.trim().match(/^(R\d+|[A-Z][A-Z0-9-]*)(?=[ \t:]|$)/)?.[1];
    out.push({ name: w && (/^R\d+$/.test(w) || directives.includes(w)) ? w : 'LOOSE', lines: [line.trim()] });
  }
  return out;
}
