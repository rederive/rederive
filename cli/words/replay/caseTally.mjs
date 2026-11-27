// How many hidden cases could be compared between two versions of a word, and on how many of those they differ.
export function caseTally(first, again, head, n) {
  let compared = 0, differ = 0;
  for (let i = 0; i < n; i++) {
    if (first[i] !== again[i] || first[i] === 'ASYNC' || first[i] === 'SKIP') continue;
    compared++; if (first[i] !== head[i]) differ++;
  }
  return { compared, differ };
}
