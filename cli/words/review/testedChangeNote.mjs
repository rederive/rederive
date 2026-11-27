// What the review says on the line of one changed, tested part of a contract: the note under the line and the annotation on the check.
export function testedChangeNote(n) {
  const head = `**${n.labelHtml}** changed · ${n.chip}`;
  const bound = n.stale.length ? `\n\n🔗 Still bound to the old version: ${n.stale.join(', ')}.` : '';
  if (n.testsMoved) return { body: `${head}\n\n${n.shown}${bound}`, finding: { level: 'notice', path: n.path, line: n.line, title: `${n.unit}: ${n.label} changed`, message: n.message } };
  return { body: `${head}\n\n🛑 **No test changed in this PR.** The hidden tests still expect the old behavior, so nothing proves this one.\n\n${n.shown}${bound}`,
    finding: { level: 'error', path: n.path, line: n.line, title: `${n.unit}: ${n.label} changed, no test did`, message: 'The hidden tests still expect the old behavior, so nothing in this PR proves the new one.' } };
}
