// The checks the editor runs on one contract file, in order, to mark what is wrong in it.
export function diagnosticChecks(role, v05, mode) {
  return ['validator', 'legacyNames', 'carried', ...(v05 || mode === 'strict' ? ['lineLints'] : []), ...(role === 'primary' ? ['codeShape'] : []), role === 'language' ? 'languageFamily' : 'primaryFamily'];
}
