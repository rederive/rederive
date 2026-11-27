// The line rdv init reports about the project's own lines in an unmanaged copy of its section: kept, dropped, or what would be.
export function adoptKeptLine(mode, applying, kept, quoted) {
  if (kept <= 0) return [];
  if (mode === 'force') return [`  ! --force-adopt ${applying ? 'dropped' : 'would drop'} ${kept} project-specific line(s): ${quoted}`];
  return [`  ! --adopt ${mode === 'keep' && applying ? 'kept' : 'would keep'} ${kept} project-specific line(s) in "## Project rules": ${quoted}`];
}
