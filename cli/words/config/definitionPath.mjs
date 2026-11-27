// Where the definition of an agent type is: a project's own (rdv-<role>) under .claude/agents of the project, the plugin's
// (rederive:<name>) under agents of the rederive plugin. none for any other type.
export function definitionPath(type) {
  if (/^rdv-[a-z]+$/.test(type)) return { where: 'project', file: `.claude/agents/${type}.md` };
  return /^rederive:[a-z][a-z-]*$/.test(type) ? { where: 'plugin', file: `agents/${type.slice('rederive:'.length)}.md` } : null;
}
