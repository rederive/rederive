// What rdv init does and reports about a project's own sir-*.md agent files when the plugin ships the roster.
export function staleAgents(files, prune) {
  const remove = [];
  const lines = [];
  for (const f of files) {
    const rel = `.claude/agents/${f.name}`;
    if (!prune) lines.push(`  ! ${rel} present — the plugin's rederive:sir-* roster is authoritative; remove with --prune-agents`);
    else if (f.plain) { remove.push(rel); lines.push(`  - ${rel} (--prune-agents: removed — the plugin's rederive:sir-* roster is authoritative)`); }
    else lines.push(`  ! ${rel} is a directory — --prune-agents only removes files/symlinks, left alone`);
  }
  if (!files.length) lines.push('  - .claude/agents/sir-*.md (skipped — the rederive plugin ships this roster as rederive:sir-*)');
  return { remove, lines };
}
