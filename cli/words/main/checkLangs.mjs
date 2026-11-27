// The languages rdv check --lang names, each once in the order given; a fault when --lang came without a value.
export function checkLangs(given, value) {
  if (given && (!value || value.startsWith('-'))) return { fault: true, only: null };
  return { fault: false, only: value ? [...new Set(value.split(',').map((l) => l.trim()).filter(Boolean))] : null };
}
