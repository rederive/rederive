// The review's lines for tests whose expected answer was rewritten and tests whose input changed.
export function rewrittenTestLines(rewritten, inputsChanged) {
  const who = (hidden) => (hidden ? '🙈 Hidden' : '👀 Visible');
  return [...rewritten.map((x) => `- ${who(x.hidden)} test \`${x.name}\`: for input ${x.input}, the expected answer was **rewritten** from <del>${x.from}</del> to <ins><b>${x.to}</b></ins>`),
    ...inputsChanged.map((x) => `- ${who(x.hidden)} test \`${x.name}\`: its input changed from ${x.from} to ${x.to}`)];
}
