// Which command rdv runs for its first argument.
export function rdvRoute(cmd, ready, lockCommands) {
  if (!cmd) return ready ? 'status' : 'help';
  if (lockCommands.includes(cmd)) return 'lock';
  const routes = { '--version': 'version', '-v': 'version', setup: 'setup', init: 'init', doctor: 'doctor', claude: 'claude', check: 'check', review: 'review', lsp: 'lsp', vis: 'vis', audit: 'audit', resynth: 'resynth', guard: 'guard' };
  return Object.hasOwn(routes, cmd) ? routes[cmd] : 'help';
}
