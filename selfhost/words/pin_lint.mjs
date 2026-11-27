// pin_lint: the word as rederive's own code composes it. The seam (selfhost/seams/pin_lint.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/pin_lint.mjs';
export const pinLint = make(m);
