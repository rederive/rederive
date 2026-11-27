// Whether a readable test file is the one its contract declares: the fingerprint the file stores, the one worked out from its tests, and the one the contract declares.
export function oracleHashStatus(matchesFile, declared, vectors) {
  if (!matchesFile) return 'file-sha';
  if (!declared) return 'undeclared';
  return declared === vectors ? 'ok' : 'declared-sha';
}
