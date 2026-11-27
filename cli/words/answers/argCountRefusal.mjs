// Why an input is set aside for its number of arguments: a function takes as many as its signature names, or at least the
// named ones when the last gathers the rest. none: the input has a number the signature allows.
export function argCountRefusal(hasRest, fixed, takes, given) {
  return (hasRest ? given < fixed : given !== takes) ? `takes ${takes} argument(s), this input has ${given}` : null;
}
