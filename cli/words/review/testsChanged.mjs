// Whether a pull request changed anything in a test file that a reader or a test can see.
export function testsChanged(counts, reordered, state) {
  return counts.some((n) => n > 0) || reordered || state !== 'ok';
}
