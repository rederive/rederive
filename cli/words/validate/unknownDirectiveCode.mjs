// The error code for a directive name SIR does not know: pseudocode, a note to the emitter, or simply unknown.
export function unknownDirectiveCode(name, pseudo, meta) {
  if (pseudo.includes(name)) return 'E_PSEUDOCODE';
  return meta.includes(name) ? 'E_EMITTER_META' : 'E_UNKNOWN_DIRECTIVE';
}
