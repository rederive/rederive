// What is wrong with a contract's test file before its fingerprints are compared: the first of five things that can stop it being read, or nothing.
export function oracleFileStatus(named, found, parsed, current, hashed) {
  if (!named) return 'no-path';
  if (!found) return 'missing';
  if (!parsed) return 'unparseable';
  if (!current) return 'legacy-encoding';
  return hashed ? null : 'unhashable';
}
