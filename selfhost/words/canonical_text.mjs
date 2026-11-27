// canonical_text: the word as rederive's own code composes it. The seam (selfhost/seams/canonical_text.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/sir-parse.mjs';
import { make } from '../seams/canonical_text.mjs';
export const canonicalText = make(m);
