// The file a definition's citation names as its document: what stands before the first comma, or none when that is no path.
export function citedDocument(where) {
  const loc = where.split(',')[0].trim();
  if (!loc || /[\n\0]/.test(loc)) return null;
  return loc;
}
