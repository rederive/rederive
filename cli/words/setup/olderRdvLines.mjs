// What rdv setup says when the rdv first on PATH is an older install: the warning and the command that makes plain rdv this one.
export function olderRdvLines(first, helpText, root, checkout) {
  if (/rdv lock/.test(helpText)) return [];
  return [
    `  ! the \`rdv\` first on your PATH (${first}) is an older install without these commands. Sessions are told to run`,
    `    this one by its full path, so it works as is. To make plain \`rdv\` this one: ${checkout ? `(cd ${root} && npm link)` : 'npm i -g rederive@latest'}`,
  ];
}
