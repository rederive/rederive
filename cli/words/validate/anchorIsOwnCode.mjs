// Whether a contract is anchored to nothing but its own code: it has no ANCHOR line, or the line ends the way rdv writes one for itself.
export function anchorIsOwnCode(anchor) {
  return anchor === null || /its own code is the only authority named$|as it behaved when locked$/.test(anchor);
}
