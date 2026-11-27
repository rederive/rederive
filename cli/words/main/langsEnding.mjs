// How rdv check ends before it starts when --lang came without a value.
export function langsEnding(langs) {
  if (!langs.fault) return null;
  return { lines: [{ to: 'err', kind: 'text', text: 'rdv check: --lang needs a value, e.g. --lang js or --lang js,ts' }], code: 2 };
}
