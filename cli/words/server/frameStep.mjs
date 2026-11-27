// What the language server does with the bytes it holds: wait for more, skip a header it cannot read, or take one whole message.
export function frameStep(sepAt, length, have) {
  if (sepAt < 0) return 'wait';
  if (length === null) return 'skip';
  return have < sepAt + 4 + length ? 'wait' : 'take';
}
