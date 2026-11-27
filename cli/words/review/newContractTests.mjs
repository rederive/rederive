// What the review says about the tests of a contract that is new in a pull request: the line under its heading, and the cell of the report.
export function newContractTests(t) {
  if (!t.found) return { line: '⚠️ No test file: nothing checks this contract yet.', cell: '– none' };
  if (!t.matches) return { line: '🛑 The test file does not match the fingerprint the contract declares.', cell: '✗ fingerprint mismatch' };
  return { line: `✅ ${t.total} tests (${t.hidden} hidden from the builders)${t.anchor === null ? '' : `, captured from ${t.anchor}`}; the fingerprint the contract declares matches the file.`,
    cell: `✓ ${t.total}${t.source === null ? '' : ` from ${t.source}`}` };
}
