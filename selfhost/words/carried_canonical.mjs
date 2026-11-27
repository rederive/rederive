// carried_canonical: the word as rederive's own code composes it. The seam (selfhost/seams/carried_canonical.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/carried_canonical.mjs';
export const carriedCanonical = make(m);
