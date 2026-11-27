// Why a directive is in the wrong file of a contract, or none when it may stand where it is.
export function registerMisfit(name, register, file) {
  if (register === null || register === '' || register === 'B' || register === file) return null;
  return `${name} belongs to the ${register === 'P' ? 'primary' : 'language file'}`;
}
