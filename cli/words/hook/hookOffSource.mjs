// Whether what a tool did falls outside the files the edit hook checks one by one: a shell command, or a file that is not
// JavaScript, TypeScript, JSON, Markdown, a SIR file or plain text. Such a step is searched for hand-made ports instead.
export function hookOffSource(tool, path) {
  return tool === 'Bash' || !/\.([mc]?[jt]sx?|json|md|sir|txt)$/.test(path ?? '.js');
}
