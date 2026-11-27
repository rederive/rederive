// What one line a Rust harness wrote stands for: an answer, a refusal, or a vector the harness could not carry. A harness fault is never read as a value.
export function batchLineOutcome(f) {
  if (!f.line) return { is: 'threw', text: 'no output: ' + f.stderr.slice(-120) };
  if (!f.parses) return { is: 'threw', text: 'unparseable: ' + f.line.slice(0, 80) };
  if (f.kind === 'throw') return { is: 'threw', text: f.throwText };
  if (f.kind === 'harness') return { is: 'narrowed', text: 'harness: ' + f.harnessText };
  if (f.kind === 'bad') return { is: 'threw', text: 'harness: not an {ok}/{throw} envelope: ' + f.line.slice(0, 80) };
  return { is: 'ok', text: '' };
}
