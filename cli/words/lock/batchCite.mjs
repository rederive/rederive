// Where a batch of recorded answers is said to come from when nothing more was said about it.
export function batchCite(cite, reference, cls, source, firstCite) {
  return cite ?? reference ?? (cls === 'self' ? `${source} as it stood` : firstCite);
}
