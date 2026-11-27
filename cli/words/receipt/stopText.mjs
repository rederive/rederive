// What is said when a held word no longer matches: what changed, and the two things that can be done about it.
export function stopText(f) {
  const head = `STOP  ${f.name} in ${f.source}`;
  if (f.state === 'missing') return `${head}\n  ${f.why}.\n  It was locked on ${f.lockedAt}. Restore it, or tell the person the lock has to be dropped.`;
  if (f.state === 'tampered') return `${head}\n  ${f.why}.\n  Recorded answers are never edited by hand. Restore .rederive/units/${f.unit}/ from git.`;
  if (f.state === 'types') return `${head}\n  ${f.why}. Its answers were recorded under the earlier definition.\n  Record it again under the new one: rdv lock ${f.name} --rules ${f.rulesPath ?? '<its contract>'}`;
  if (f.state === 'rules') return `${head}\n  ${f.why}. Its answers have not changed.\n  If the code already does what the rules now say: rdv lock ${f.name} --rules ${f.rulesPath ?? '<its rules file>'}\n  If the rules now ask for something the code does not do: change the code to match (in vibe mode, have a builder rewrite it from the rules), then record both together: rdv relock ${f.name} --accept --reason "<the person's words>" --rules ${f.rulesPath ?? '<its rules file>'}`;
  const shown = f.misses.slice(0, 3); const lines = shown.map((m) => `    ${m.call}\n        was  ${m.expected}\n        now  ${m.got}`);
  const more = f.missCount > shown.length ? `\n    …and ${f.missCount - shown.length} more` : '';
  return `${head}\n  It no longer does what it was locked to do: ${f.missCount} of ${f.total} recorded answers changed.\n${lines.join('\n')}${more}\n`
    + `  Locked ${f.lockedAt}. If the person asked for this change: ${f.hasRules ? 'update its rules to say the new behaviour, then ' : ''}rdv relock ${f.name} --accept --reason "<their words>"${f.hasRules ? ` --rules ${f.rulesPath ?? '<its rules file>'}` : ''}   (rdv relock ${f.name} lists every changed answer first)\n  If they did not: it is a mistake. Undo or fix the edit.`;
}
