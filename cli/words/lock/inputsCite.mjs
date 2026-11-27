// Where a batch of inputs given by hand is said to come from: the reference named, else what --cite says (unless real
// answers were given with it, which take the citation), else the file itself, as it stood or as written for this.
export function inputsCite(reference, anchored, cite, self, rel) {
  return reference ?? (anchored ? null : cite) ?? (self ? `${rel} as it stood` : `${rel}, written for this`);
}
