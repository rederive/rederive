// The line rdv init reports for a file that carries an unmanaged copy of its section.
export function adoptHeadLine(mode, file, heading, kept) {
  if (mode === 'force') return `  ~ ${file} (--force-adopt: replaced the unmanaged '${heading}' block with the managed section)`;
  if (mode === 'keep') return `  ~ ${file} (--adopt: replaced the unmanaged '${heading}' block with the managed section${kept > 0 ? ' + a Project rules section' : ''})`;
  return `  ! ${file} already carries this section unmanaged — not duplicated; use --adopt to replace the unmanaged block with the managed one`;
}
