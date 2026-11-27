// What the review says on the line of one rewritten test answer: the note under the line and the annotation on the check.
export function rewrittenAnswerNote(x) {
  const [word, opening] = x.hidden ? ['Hidden', '🙈 **Hidden test'] : ['Visible', '👀 **Visible test'];
  return { body: `${opening} \`${x.name}\`: answer rewritten.** For input ${x.inputHtml} it expected <del>${x.fromHtml}</del>, captured from ${x.source}. Now it expects <ins><b>${x.toHtml}</b></ins>.\n\n🛑 ${x.source} still gives the old answer. Edit the contract's anchor (or add a new unit) instead of the test.`,
    finding: { level: 'error', path: x.path, line: x.line, title: `${word} test ${x.name}: answer rewritten`, message: `For input ${x.input} it expected ${x.from}, captured from ${x.source}. Now it expects ${x.to}. ${x.source} still gives the old answer.` } };
}
