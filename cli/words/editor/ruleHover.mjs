// What the editor shows when the cursor rests on the name of a rule: the rule as the contract states it, what it cites, and where else it is named.
export function ruleHover(name, rule, namedBy) {
  if (rule === null) return `**${name}** — not a rule of this unit's primary`;
  const cited = rule.cited.length ? ['', rule.cited.map((c) => `\`${c.split(' ')[0]}\` ${c.slice(c.indexOf(' ') + 1)}`).join('  \n')] : [];
  const named = namedBy.length ? ['', `Named by: ${namedBy.map((x) => `${x.file}:${x.line + 1}`).join(', ')}`] : [];
  return [`**${name}** (primary, line ${rule.line + 1})`, '', rule.text, ...cited, ...named].join('\n');
}
