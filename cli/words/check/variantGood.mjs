// Whether one variant of a unit passed rdv check: every held-out answer, every hash, its carried data, and its type check and binding when it has them.
export function variantGood(v) {
  return v.full && v.hashes && v.carriedOk && (v.typeCheckOk ?? true) && (v.bindingOk ?? true);
}
