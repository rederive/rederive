// The line rdv adds below its own "start these agents" text when the project names its own agent definition for the role: which
// agent to start each one as. Nothing when the project names none.
export function agentTypeNote(role, type, set) {
  return set ? [`This project starts every ${role} as ${type} (agents.${role}.type; rdv config shows it): start each one named above as ${type}, not as the agent named there.`] : [];
}
