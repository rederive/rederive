// Every piece reached from the starting ones: a declaring piece is reached when a piece already reached uses a name it declares.
export function reachedPieces(pieces, start) {
  const taken = new Set(start); const wanted = start.flatMap((i) => pieces[i].uses);
  while (wanted.length) {
    const n = wanted.pop();
    for (let i = 0; i < pieces.length; i++) if (!taken.has(i) && pieces[i].declares !== null && pieces[i].declares.includes(n)) { taken.add(i); wanted.push(...pieces[i].uses); }
  }
  return [...taken].sort((a, b) => a - b);
}
