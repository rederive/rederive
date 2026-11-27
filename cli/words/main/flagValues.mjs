// Every value given with a flag that may be repeated on a command line: the argument after each appearance of the flag.
export function flagValues(argv, name) {
  const out = [];
  for (let i = 0; i + 1 < argv.length; i++) if (argv[i] === name) out.push(argv[i + 1]);
  return out;
}
