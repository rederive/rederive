// Do two versions of a contract differ only in lines of the named directives? Line for line: the same number of lines, and where
// two lines differ both are lines of one and the same named directive.
export function onlyLinesDiffer(before, after, names) {
  const a = before.split('\n'), b = after.split('\n');
  if (a.length !== b.length) return false;
  const named = (line) => names.find((n) => line.startsWith(`${n} `)) ?? null;
  return a.every((line, i) => line === b[i] || (named(line) !== null && named(line) === named(b[i])));
}
