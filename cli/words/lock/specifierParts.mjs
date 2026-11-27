// An import specifier in two parts: what is imported, and the query after it (from its first question mark on).
export function specifierParts(specifier) {
  const query = specifier.includes('?') ? specifier.slice(specifier.indexOf('?')) : '';
  return { spec: query ? specifier.slice(0, -query.length) : specifier, query };
}
