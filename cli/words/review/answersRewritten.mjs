// Whether rewritten test answers are a Stop: the contract promises to match a package, still names the same one, and answers captured from it were changed.
export function answersRewritten(rewritten, packageFidelity, anchorBefore, anchorAfter) {
  return rewritten > 0 && packageFidelity && anchorBefore === anchorAfter;
}
