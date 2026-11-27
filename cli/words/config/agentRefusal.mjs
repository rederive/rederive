// Why rdv config refuses to write an agent setting, as one sentence; none when it may. An agent's model is written into a
// definition of this project, so not with --global; a role may be pointed at the project's own definition only once that file is there.
export function agentRefusal(key, said, there, global) {
  if (/^agents\.[a-z]+\.model$/.test(key)) return global ? `rdv config: ${key} is written into this project's .claude/agents, never for every project: leave out --global.` : null;
  const m = /^agents\.([a-z]+)\.type$/.exec(key);
  return m !== null && said.startsWith('rdv-') && !there ? `rdv config: ${key} may be ${said} only once .claude/agents/${said}.md is there. To make it: rdv config set agents.${m[1]}.model <model>` : null;
}
