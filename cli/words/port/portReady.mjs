// What rdv port does once it knows the word and the toolchain: refuse the word, refuse for want of a toolchain, grade what was built, or stage builders.
export function portReady(refused, toolchainHint, grade) {
  if (refused !== null) return ['refuse'];
  if (toolchainHint !== null) return ['refuseToolchain'];
  if (grade) return ['grade'];
  return ['native'];
}
