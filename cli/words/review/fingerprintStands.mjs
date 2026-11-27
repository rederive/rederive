// Whether a test file is the one its contract declares: the fingerprint worked out from the file, the one the file stores and the one the contract declares are all the same.
export function fingerprintStands(computed, stored, declared) {
  return Boolean(computed) && computed === stored && computed === declared;
}
