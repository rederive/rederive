// The text one name is made of, from the pieces of its file: the taken pieces as written, in file order, one to a line.
import { startPieces } from './startPieces.mjs';
import { reachedPieces } from './reachedPieces.mjs';
export function piecesTaken(pieces, name) {
  const start = startPieces(pieces, name);
  return start ? reachedPieces(pieces, start).map((i) => pieces[i].text).join('\n') : null;
}
