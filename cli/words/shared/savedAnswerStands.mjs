// Whether an answer kept from an earlier run may be used in this one. In development rdv keeps what it worked out (a contract is
// valid, a word still gives its recorded answers) and does not work it out again while the files it came from look the same. It is
// never used when the person asks for a rescan, when another rdv worked it out, or when it found something wrong: a word that did
// not match is run again every time. A composition: whether the files look the same is the word keptIsCurrent.
import { keptIsCurrent } from './keptIsCurrent.mjs';
export function savedAnswerStands(saved, seen, tool, rescan) {
  if (rescan || saved === null || saved.tool !== tool || !saved.clean) return false;
  return keptIsCurrent(saved.seen, seen);
}
