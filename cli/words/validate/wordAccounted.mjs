// Whether a word in a recorded answer is accounted for: stated or supplied outright, or made where a stated piece meets a supplied one.
import { wordSupplied } from './wordSupplied.mjs';
import { wordJoined } from './wordJoined.mjs';
export function wordAccounted(w, stated, given) {
  return wordSupplied(w, stated, given) || wordJoined(w, stated, given);
}
