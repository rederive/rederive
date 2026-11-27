// What kind of file an edit touched, as the edit hook sees it from the file's path inside the project: recorded answers
// (never edited by hand), some other file of rederive's own, or anything else.
export function hookFileKind(rel, unitsPrefix) {
  if (rel.startsWith(unitsPrefix) && /[\\/]oracles?[\\/]/.test(rel)) return 'answers';
  return rel.startsWith('.rederive') ? 'inside' : 'other';
}
