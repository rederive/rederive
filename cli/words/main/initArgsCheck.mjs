// What rdv init makes of its arguments before it touches anything: help was asked for, or a flag it does not know.
export function initArgsCheck(argv, flags, valueFlags) {
  let help = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('-')) continue;
    if (a === '--help' || a === '-h') { help = true; continue; }
    if (!flags.includes(a)) return { help: false, unknown: a };
    if (valueFlags.includes(a)) i++;
  }
  return { help, unknown: null };
}
