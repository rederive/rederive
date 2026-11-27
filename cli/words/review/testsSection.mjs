// The Tests part of the review of one changed contract: nothing when its test file did not change, else a heading and one line per change.
export function testsSection(path, lines) {
  if (path === null) return '';
  return `\n\n#### Tests · \`${path}\`\n${lines.length ? lines.join('\n') : 'Re-hashed only: no case changed.'}`;
}
