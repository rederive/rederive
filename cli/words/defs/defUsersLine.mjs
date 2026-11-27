// The line of rdv defs that says which words use a definition, and which of them were recorded before it changed.
export function defUsersLine(count, users, staleCount, stale) {
  return `    used by ${count} word(s)${count > 0 ? `: ${users}` : ''}${staleCount > 0 ? `\n    CHANGED since ${staleCount} of them were recorded: ${stale}. Record each again: rdv lock <name> --rules <its rules file>` : ''}`;
}
