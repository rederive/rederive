// Which recorded examples a builder is shown, by their places in order: the shortest first, then a spread over the longer ones.
import { examplesShortest } from './examplesShortest.mjs';
import { examplesSpread } from './examplesSpread.mjs';
export function examplesChosen(lengths, most, chars) {
  return examplesSpread(lengths, examplesShortest(lengths, most, chars), most, chars);
}
