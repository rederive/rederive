// The review's part for a contract that is new in a pull request: its Stops, the annotations for them, its row of the report and its block of the comment.
export function newContractPart(n) {
  const bad = n.checks.filter((c) => c.startsWith('🛑'));
  return { stops: bad.length,
    findings: bad.map((c) => ({ level: 'error', path: n.path, line: 1, title: `${n.unit}: new contract`, message: c.slice(3).replace(/<[^>]+>/g, '') })),
    unit: { unit: n.unit, path: n.path, status: bad.length ? 'fail' : 'pass', change: 'new contract', tests: n.testsCell, bindings: n.bindingsCell, citations: '✓' },
    block: `### \`${n.path}\` · new contract${n.anchor ? ` · anchored to ${n.anchor}` : ''}\n${n.checks.map((c) => `> ${c}`).join('\n>\n')}\n\n${n.reading}` };
}
