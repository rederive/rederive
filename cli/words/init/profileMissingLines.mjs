// What rdv init says when the profile asked for does not exist: its name, where it was looked for, and the profiles that are there.
export function profileMissingLines(lang, type, dir, available) {
  return [`rdv init: no profile '${lang}-${type}' in ${dir}`, available.length ? `  available: ${available.join(', ')}` : '  (no profiles found there)'];
}
