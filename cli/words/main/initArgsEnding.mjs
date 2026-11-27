// How rdv init ends before it starts, from what its arguments were found to hold: an unknown flag is an error, help is shown and is none.
export function initArgsEnding(check) {
  if (check.unknown !== null) return { lines: [{ to: 'err', kind: 'text', text: `rdv init: unknown flag '${check.unknown}'\n` }, { to: 'err', kind: 'initUsage', text: '' }], code: 2 };
  if (check.help) return { lines: [{ to: 'out', kind: 'initUsage', text: '' }], code: 0 };
  return null;
}
