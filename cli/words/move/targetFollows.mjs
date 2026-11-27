// After a move, does an import still name the file it named before? It does when it named a file before, names one now, and the
// one it names now is where the earlier one went (or the earlier one itself, when that file did not move).
export function targetFollows(was, now, movedTo) {
  if (was === null || now === null) return false;
  return now === (movedTo ?? was);
}
