// The line rdv init --refresh reports for one file, from what it did with it.
export function refreshLine(action, rel, hint) {
  switch (action) {
    case 'create': return `  + ${rel} (created via --refresh)`;
    case 'current': return `  = ${rel} (already the current profile version)`;
    case 'refuse': return `  ! ${rel} (local edits since last init — refusing to refresh; use --refresh --force to overwrite and lose them)`;
    case 'refresh': return `  ~ ${rel} (refreshed from profile; was: ${hint})`;
    default: return `  ! ${rel} (--refresh --force: overwrote local edits; was: ${hint})`;
  }
}
