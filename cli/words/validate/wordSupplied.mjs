// Whether a word in a recorded answer is accounted for outright: the contract uses it, or the call's own arguments supplied it.
export function wordSupplied(w, stated, given) {
  return stated.includes(w) || given.includes(w) || given.toLowerCase().includes(w.toLowerCase());
}
