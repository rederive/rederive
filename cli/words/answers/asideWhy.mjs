// Why an input is set aside when its answer cannot be recorded: the answer holds an object that is not a plain value, or
// whatever reason was given, cut to 110 characters.
export function asideWhy(kind, message, why) {
  return kind ? `the answer contains a ${kind} object, which is not a plain value (turn it into text or a number first)` : (message ?? why ?? 'not recordable').slice(0, 110);
}
