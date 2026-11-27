// Whether one entry of Claude's plugin list says the plugin is installed and on for this project.
export function pluginEntryFits(idMatches, enabled, scope, hasPath) {
  if (!idMatches || !enabled) return 'no';
  if (scope === 'user') return 'yes';
  return scope === 'project' && hasPath ? 'if-here' : 'no';
}
