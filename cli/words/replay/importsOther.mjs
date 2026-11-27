// Whether a piece of JavaScript or TypeScript source brings in another file: an import with a from clause or of a bare name
// at the start of a line, a dynamic import, or a require. It reads the text as characters, not as a program: a form inside
// a comment or a string counts too. No source at all (none) brings in nothing.
const IMPORTS = /^\s*import\s[^;]*?from\s*['"]|^\s*import\s*['"]|\bimport\s*\(|\brequire\s*\(/m;
export function importsOther(text) {
  return text !== null && IMPORTS.test(text);
}
