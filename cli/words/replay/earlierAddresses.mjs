// Where a word's code may stand in an earlier state of the project: where it is now, then where each move took it from, the latest move first.
export function earlierAddresses(source, moves) {
  const out = [source];
  for (let i = moves.length - 1; i >= 0; i--) if (!out.includes(moves[i].from)) out.push(moves[i].from);
  return out;
}
