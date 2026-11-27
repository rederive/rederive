// How rdv ends when its first argument names no command: help that was asked for is shown and is no error; anything else is a usage error.
export function rdvHelpEnd(cmd, all) {
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') return { unknown: null, page: all ? 'usage' : 'front', toError: false, code: 0 };
  return { unknown: cmd ? `rdv: unknown command '${cmd}'\n` : null, page: 'front', toError: true, code: 2 };
}
