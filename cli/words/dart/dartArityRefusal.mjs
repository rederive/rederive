// What is said when a Dart function does not take as many arguments as its contract's signature has, or none when the two agree.
export function dartArityRefusal(symbol, dartCount, sigCount, self) {
  if (dartCount === sigCount) return null;
  return `${symbol} takes ${dartCount} argument(s) in Dart${self ? ' (what it is called on comes first)' : ''}, and its SIG has ${sigCount}`;
}
