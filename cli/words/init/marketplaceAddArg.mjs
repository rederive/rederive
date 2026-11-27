// What a person would type after "/plugin marketplace add" for a marketplace: its repository, else its path, else its source.
export function marketplaceAddArg(m) {
  if (m && typeof m === 'object') {
    if (typeof m.repo === 'string') return m.repo;
    if (typeof m.path === 'string') return m.path;
    if (typeof m.source === 'string') return m.source;
  }
  return String(m);
}
