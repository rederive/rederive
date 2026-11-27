// Whether a recorded text holds wording no line of the contract states: a phrase with a word that is not accounted for.
import { phraseUnstated } from './phraseUnstated.mjs';
import { wordingWords } from './wordingWords.mjs';
import { wordAccounted } from './wordAccounted.mjs';
export function wordingUnstated(v, stated, given) {
  return phraseUnstated(v, stated) && wordingWords(v, stated).some((w) => !wordAccounted(w, stated, given));
}
