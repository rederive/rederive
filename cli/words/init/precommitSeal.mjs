// Whether rdv init writes the git pre-commit hook, and the line it reports when it does not.
export function precommitSeal(hasGit, hook, mark) {
  if (!hasGit) return { write: false, line: '  ! no .git here — pre-commit seal skipped (CI workflow still written)' };
  if (hook === null) return { write: true, line: null };
  return { write: false, line: hook.includes(mark) ? '  = .git/hooks/pre-commit (already wired)' : '  ! .git/hooks/pre-commit exists and is not ours — add this line yourself:\n      node "$(git rev-parse --show-toplevel)/.rederive/verify-changed.mjs" --precommit' };
}
