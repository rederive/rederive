// What a graded adversarial pass says of the attack inputs no build answered in time: how many, the limit, and the first
// four calls. none when every input was answered.
export function slowSays(calls, seconds) {
  if (!calls.length) return null;
  return `${calls.length} input(s) were set aside because no answer came within ${seconds} seconds. A call that does not answer is behaviour too, and each is a point:\n${calls.slice(0, 4).map((c) => `    ${c}`).join('\n')}`;
}
