// Why rdv relock --accept will not record a change to a word that has written rules, before its new rules are read: the rules
// must move with the behaviour, in the same command, and rules a person has declared working are locked. none: it may go on.
export function relockRulesRefusal(f) {
  if (!f.ruled) return null;
  if (!f.rulesArg || f.rulesArg.startsWith('--')) return `${f.name} has written rules, and ${f.changed} of its recorded answers changed. A changed answer means a rule changed, or a rule was missing. Update its rules to say the new behaviour, then:\n  rdv relock ${f.name} --accept --reason "<their words>" --rules ${f.rulesFile ?? '<its rules file>'}`;
  if (f.accepted) return `The rules for ${f.name} are locked: ${f.accepted.by} declared it working as expected on ${f.accepted.at}. To change them, reopen it first: rdv accept ${f.name} --reopen --by <name> --reason "<why>"`;
  return null;
}
