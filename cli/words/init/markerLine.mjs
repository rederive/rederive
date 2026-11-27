// The line rdv init reports for a CLAUDE.md or AGENTS.md after merging its managed section into it.
export function markerLine(file, had, hadMarker, mirrored, changed) {
  if (!changed) return `  = ${file} (unchanged)`;
  return `  ${had ? '~' : '+'} ${file} (marker section ${hadMarker ? 'updated' : 'added'}${mirrored ? ' + mirrored Project rules' : ''})`;
}
