// The Stop the review gives when a pull request leaves a test file that cannot be read as one.
export function oracleUnreadableText(path, state) {
  const what = state === 'unparseable' ? 'not valid JSON' : state === 'malformed-cases' ? 'not a valid oracle (some cases are not maps)' : state === 'too-deep' ? 'nested too deep to compare (over 2000 levels)' : 'not an oracle (no frozen and heldout lists)';
  return `After this PR the test file ${path} is ${what}: nothing can check this contract.`;
}
