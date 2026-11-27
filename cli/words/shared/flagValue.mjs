// The value given with a flag on a command line: the argument after the flag's first appearance, or a fallback when the flag is not there.
export function flagValue(argv, name, fallback) {
  const i = argv.indexOf(name);
  if (i < 0) return fallback;
  return i + 1 < argv.length ? argv[i + 1] : null;
}
