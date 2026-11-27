// What rdv init does with an unmanaged copy of its section in CLAUDE.md or AGENTS.md, from the two adopt flags: replace it or leave it, which of the project's own lines stay, and which lines the next file mirrors.
export function adoptDecision(adopt, forceAdopt, dryRun, keptLines, shared) {
  const mode = forceAdopt ? 'force' : adopt ? 'keep' : 'offer';
  const keep = mode === 'keep';
  return { mode, write: mode !== 'offer' && !dryRun, kept: keep ? [...keptLines] : [], shared: keep ? [...keptLines] : [...shared] };
}
