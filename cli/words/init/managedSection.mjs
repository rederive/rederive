// The section rdv init manages in CLAUDE.md and AGENTS.md: the profile's own, put between the markers when it lacks them, or the generic frame.
export function managedSection(own, frame, begin, end) {
  if (!own) return frame;
  return own.includes(begin) ? own : `${begin}\n${own.trim()}\n${end}\n`;
}
