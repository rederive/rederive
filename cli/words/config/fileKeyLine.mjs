// What rdv config says about one key it found in a settings file and cannot use. none when there is nothing to say: the key is
// a setting with a value it may hold, or it belongs to another command.
const OTHERS = ['source', 'notSource', 'standsFor', 'rdv', 'setupAt', 'verifier'];
export function fileKeyLine(where, key, raw, kind, usable) {
  if (OTHERS.includes(key.split('.')[0])) return null;
  if (kind === null) return `  ${where}: ${key} is not a setting rdv knows. It is ignored.`;
  if (kind.shorthand) return `  ${where}: ${key} is not read from a file. It is shorthand: rdv config set ${key} <value> writes what it stands for.`;
  return usable ? null : `  ${where}: ${key} is ${raw}, which cannot be used: it may be ${kind.may}. It is ignored.`;
}
