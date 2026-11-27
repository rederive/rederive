// Where taking starts for one name: the places of the pieces that declare nothing and of those that declare the name; null when none declares it.
export function startPieces(pieces, name) {
  const start = []; let found = false;
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i].declares === null) start.push(i);
    else if (pieces[i].declares.includes(name)) { start.push(i); found = true; }
  }
  return found ? start : null;
}
