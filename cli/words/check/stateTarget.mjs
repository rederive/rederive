// The argument a contract's STATE line says the word changes, and its place among the arguments of the SIG; none when the line names no argument of the SIG.
export function stateTarget(args, names) {
  const m = args.match(/^mutates\s+(\w+)/);
  const index = m ? names.indexOf(m[1]) : -1;
  return index < 0 ? null : { name: m[1], index };
}
