// A rule's table of values as one text to compare with another rule's: its numbers joined by commas, or none when it has fewer than ten.
import { numbersIn } from './numbersIn.mjs';
export function numbersKey(t) {
  const n = numbersIn(t);
  return n.length >= 10 ? n.join(',') : null;
}
