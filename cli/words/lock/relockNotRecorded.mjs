// What rdv relock says when it has shown the answers that would change and was not told to record them.
export function relockNotRecorded(name, ruled, rulesPath) {
  return `\nNothing recorded. Record it only if EVERY answer above changed because of what the person asked for:\n  rdv relock ${name} --accept --reason "<their words>"${ruled ? ` --rules ${rulesPath ?? '<its updated rules file>'}` : ''}${ruled ? `\n${name} has written rules: update them to say the new behaviour first. A changed answer means a rule changed, or a rule was missing.` : ''}\nIf any of them is not explained by their request, ask them first.`;
}
