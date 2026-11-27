// The contract debt message for recorded answers that hold wording no rule states, with one of the texts as an example.
export function unstatedTextNote(count, example) {
  return `the recorded answers contain wording no rule states (${count} text(s), e.g. ${JSON.stringify(example.length > 60 ? example.slice(0, 59) + '…' : example)}). PIN the exact text, or have the function answer with a code`;
}
