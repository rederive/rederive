// The fingerprint a record keeps of a word's file, after that file was moved or had an import in it readdressed: it follows the
// file only when the code was what the fingerprint named before the move.
export function movedFingerprint(recorded, same, now) {
  return recorded !== null && same ? now : recorded;
}
