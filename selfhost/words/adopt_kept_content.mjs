// adopt_kept_content: the word as rederive's own code composes it. The seam (selfhost/seams/adopt_kept_content.mjs) says how; the module is the live one.
import * as m from '../../cli/lib/adopt.mts';
import { make } from '../seams/adopt_kept_content.mjs';
export const adoptKeptContent = make(m);
