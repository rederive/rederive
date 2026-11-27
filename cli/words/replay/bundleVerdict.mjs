// Why a word that needs other files is not sent to the held-out verifier together with them, or none when it is sent:
// too many files, or too much text.
export function bundleVerdict(files, units) {
  if (files > 300) return `it needs ${files} other files, and at most 300 go with a word`;
  if (units > 2000000) return `it and the files it needs come to ${units} characters, and at most 2000000 are sent for a word`;
  return null;
}
