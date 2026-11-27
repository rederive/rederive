// display_value: the word as rederive's own code composes it. The seam (selfhost/seams/display_value.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/canon.mjs';
import { make } from '../seams/display_value.mjs';
export const displayValue = make(m);
