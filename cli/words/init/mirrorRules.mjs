// The project's own lines that --adopt kept from CLAUDE.md, mirrored under the managed section of the next file when they belong there.
export function mirrorRules(next, kept, adopt, forceAdopt) {
  const mirrored = adopt && !forceAdopt && kept.length > 0 && !next.includes('## Project rules');
  if (!mirrored) return { text: next, mirrored: false };
  return { text: next.trim() + '\n\n## Project rules (kept by `rdv init --adopt` — review and merge)\n\n' + kept.join('\n\n') + '\n', mirrored: true };
}
