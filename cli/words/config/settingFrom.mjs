// The value of a setting that is in force, and where it comes from: the project's file wins, then the file for every project, then the default.
export function settingFrom(project, global, fallback) {
  if (project !== null) return { value: project, from: 'project' };
  return global !== null ? { value: global, from: 'global' } : { value: fallback, from: 'builtin' };
}
