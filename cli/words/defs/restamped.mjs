// The lines of a definitions file with fingerprints written in: each definition being stamped loses its old AS-OF lines and gains one new AS-OF line at the end of its block.
export function restamped(lines, day) {
  const out = []; let open = null;
  for (const l of lines) {
    if (l.kind === 'asOf' && open !== null) continue;
    if (!(l.kind === 'body' || l.kind === 'asOf')) { if (open !== null) out.push(`  AS-OF ${open} ${day}`); open = l.stamp; }
    out.push(l.text);
  }
  if (open !== null) out.push(`  AS-OF ${open} ${day}`);
  return out;
}
