// What the session brief adds about agents when the project starts roles as its own definitions: one line naming, for each role it
// sets, the agent to start and its model. Nothing when it sets none.
export function agentsBrief(rows) {
  const set = rows.filter((r) => r.set);
  return set.length ? [`When rdv names agents to start, start these roles as this project's own agent definitions (rdv config): ${set.map((r) => `${r.role} as ${r.type} (model ${r.model})`).join(', ')}. Do not pass a model of your own when you start them; the definition sets it.`] : [];
}
