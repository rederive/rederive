// Every function a Dart source declares with a body, with how much it decides and calculates: the Dart side of rdv's measure of
// logic that is in no word. A composition, and it decides nothing: the comments and strings are blanked (dartPlainCode), the
// functions and their bodies are found (dartFunctionSpans), and each body is counted (dartLogicCount).
import { dartPlainCode } from './dartPlainCode.mjs';
import { dartFunctionSpans } from './dartFunctionSpans.mjs';
import { dartLogicCount } from './dartLogicCount.mjs';
export function dartLogicIn(src) {
  const plain = dartPlainCode(src);
  return dartFunctionSpans(plain).map((f) => ({ fn: f.fn, line: f.line, ...dartLogicCount(plain.slice(f.start, f.end)) }));
}
