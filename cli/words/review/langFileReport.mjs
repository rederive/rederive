// What the review says about a language file changed on its own, without its contract: the block of the comment, the row of the report, and the annotation when its binding is broken.
export function langFileReport(unit, file, lang, status) {
  const head = `### \`${file}\` · ${lang} language file\n`;
  const row = { unit, path: file, status: 'pass', change: `${lang} file only`, tests: '–', bindings: `${lang} ✓`, citations: '–' };
  if (status === null) return { block: `${head}Removed.`, row: { ...row, change: `${lang} file removed`, bindings: '–' }, finding: null };
  if (status === 'ok') return { block: `${head}Changed. Still bound to the current primary.`, row, finding: null };
  return { block: `${head}🛑 Changed, and its binding is **${status}**: \`rdv check\` refuses it until it is re-bound.`, row: { ...row, status: 'fail', bindings: `${lang} ✗ ${status}` },
    finding: { level: 'error', path: file, title: `${unit}: ${lang} file ${status}`, message: `Changed, and its binding is ${status}: rdv check refuses it until it is re-bound.` } };
}
