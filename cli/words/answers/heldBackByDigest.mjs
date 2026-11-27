// Is a recorded answer held back from builders? Decided by the fingerprint of its arguments, so the same call always lands
// on the same side: about one in three is held back.
export function heldBackByDigest(digest) {
  return parseInt(digest.slice(0, 8), 16) % 3 === 0;
}
