// canonical_string: the word as rederive's own code composes it. The seam (selfhost/seams/canonical_string.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/canon.mjs';
import { make } from '../seams/canonical_string.mjs';
export const canonicalString = make(m);
