// Which kind of source new recorded answers are said to come from: the one named, a reference when one was given, else the usual one.
export function sourceChoice(source, reference, fallback) {
  return source ?? (reference ? 'reference' : fallback);
}
