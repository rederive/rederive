// The npm package a definition's citation names at its start, or none when it does not begin with a package name.
export function citedPackageName(where) {
  const m = where.match(/^(@?[a-z0-9][\w.-]*(?:\/[a-z0-9][\w.-]*)?)(?:[@ ]\s*v?(\d[\w.+-]*))?/i);
  return m ? m[1] : null;
}
