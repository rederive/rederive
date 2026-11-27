// Does what a function decides count as part of a held word? It does when the function is held, or when its file holds words,
// does not export it, and a held function of that file reaches it or it is written inside one.
export function partOfWord(fn, held, exported, reached, mine) {
  const parts = fn.split('.');
  return held || (exported !== null && !exported.includes(parts[0]) && (reached.includes(parts.at(-1)) || mine.some((m) => fn.startsWith(`${m}.`))));
}
