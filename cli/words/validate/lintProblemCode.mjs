// What one problem the family lint reports is called: its error code, DENSITY for the one that is advisory, or SEEN for one already reported.
export function lintProblemCode(p) {
  if (/carried data declared under DEPENDS-ON/.test(p)) return 'E_CARRIED_AS_DEPENDENCY';
  if (/language leak/.test(p)) return 'E_LANGUAGE_LEAK';
  if (/behavior in a language file/.test(p)) return 'E_REGISTER';
  if (/pin without a citation/.test(p)) return 'E_UNCITED_PIN';
  if (/transcription density/.test(p)) return 'DENSITY';
  if (/STALE|registry|PRIMARY-SHA256/.test(p)) return 'SEEN';
  return 'E_LINT';
}
