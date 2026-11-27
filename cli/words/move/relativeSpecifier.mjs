// How one file of a project names another in an import: the relative specifier from the file that imports to the file imported.
export function relativeSpecifier(from, to) {
  const here = from.split('/').slice(0, -1), there = to.split('/'); const folders = there.length - 1;
  let shared = 0; while (shared < here.length && shared < folders && here[shared] === there[shared]) shared++;
  return ('../'.repeat(here.length - shared) || './') + there.slice(shared).join('/');
}
