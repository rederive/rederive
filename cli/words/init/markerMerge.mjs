// How rdv init puts its managed section into a CLAUDE.md or AGENTS.md: in place of the marked block when there is one, at the end when there is none.
export function markerMerge(existing, section, begin, end) {
  const b = existing.indexOf(begin);
  const e = existing.indexOf(end);
  if (b >= 0 && e > b) return existing.slice(0, b) + section.trimEnd() + existing.slice(e + end.length);
  return (existing.trimEnd() + '\n\n' + section).trimStart();
}
