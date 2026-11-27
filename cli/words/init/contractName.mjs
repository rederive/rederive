// The contract file rdv init names in a profile's CLAUDE.md section: the project's own first, else the profile's, else one named after the profile type.
export function contractName(inRepo, inProfile, type) {
  return inRepo || inProfile || `${type ?? 'default'}.contract.yaml`;
}
