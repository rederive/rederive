// Whether rdv defs ends in failure: a definitions file could not be read, a cited source has changed, or a word was recorded under an older definition.
export function defsFailed(errors, moved, stale) {
  return errors > 0 || moved > 0 || stale > 0;
}
