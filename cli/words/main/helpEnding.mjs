// What rdv prints, where, and its exit code, when its first argument names no command.
export function helpEnding(end) {
  const lines = [];
  if (end.unknown !== null) lines.push({ to: 'err', kind: 'text', text: end.unknown });
  lines.push({ to: end.toError ? 'err' : 'out', kind: end.page, text: '' });
  return { lines, code: end.code };
}
