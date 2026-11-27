// The lines rdv init reports for a file that carries an unmanaged copy of its section.
import { keptQuoted } from './keptQuoted.mjs';
import { adoptHeadLine } from './adoptHeadLine.mjs';
import { adoptKeptLine } from './adoptKeptLine.mjs';
export function adoptLines(mode, file, heading, kept, applying) {
  return [adoptHeadLine(mode, file, heading, kept.length), ...adoptKeptLine(mode, applying, kept.length, keptQuoted(kept))];
}
