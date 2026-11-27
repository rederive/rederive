// How serious the editor shows a validator warning: a legacy spelling in a file read as legacy is only a hint.
export function warningSeverity(mode, code) {
  return mode === 'legacy' && /^W_LEGACY|^W_UNINDENTED/.test(code) ? 4 : 2;
}
