// Which file of the project a relative import specifier names, read from the file it is written in. none for a specifier that
// is not relative (a package, a built-in, an address) and for one that climbs out of the project.
export function specifierTarget(from, spec) {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return null;
  const at = from.split('/').slice(0, -1);
  for (const piece of spec.split('/')) {
    if (piece === '..') { if (at.pop() === undefined) return null; }
    else if (!['', '.'].includes(piece)) at.push(piece);
  }
  return at.join('/') || null;
}
