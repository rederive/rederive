// Why rdv check halts on a bundle it cannot verify: what it lacks, else the reason found, else the spec version it was built against.
export function haltWhy(lacks, reason, specVersion, supportedSpec, implemented) {
  if (lacks) return lacks;
  if (reason) return reason;
  return `built against SIR spec v${specVersion} and declares no \`features\` — without a declared feature set this rdv accepts specVersion ≤ v${supportedSpec}; a newer bundle (v0.5 included) verifies through the feature gate when every feature it declares is implemented here (${implemented.join(', ')})`;
}
