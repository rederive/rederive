// The count a command takes from an option such as --n: the whole number the option's text begins with, the usual count when
// the option was not given or names no number or names zero, and never less than the least the command allows.
export function countOption(given, usual, least) {
  const n = given === null ? usual : parseInt(given, 10) || usual;
  return Math.max(least, n);
}
