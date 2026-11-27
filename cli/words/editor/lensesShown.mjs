// The lines of state the editor shows above a contract file, in order.
export function lensesShown(role, langFiles, pre05, mode, oracle) {
  if (role !== 'primary') return ['binding'];
  const first = langFiles > 0 ? ['bindings'] : pre05 && mode === 'legacy' ? ['legacyNote'] : [];
  return oracle ? [...first, 'oracle'] : first;
}
