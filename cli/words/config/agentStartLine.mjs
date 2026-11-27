// One line of "start these agents": the agent's label and the file it reads, and, when the project names its own definition for that
// role, which agent to start it as.
export function agentStartLine(label, path, type, set) {
  return set ? `${label} (start as ${type}): ${path}` : `${label}: ${path}`;
}
