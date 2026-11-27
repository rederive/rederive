// How rdv doctor writes an rdv: its version, an at sign, and its commit, or a word for a commit that is not known or was never recorded.
export function rdvVersionShown(version, recorded, commit) {
  if (!recorded) return `${version}@unrecorded`;
  return `${version}@${commit ?? 'unknown'}`;
}
