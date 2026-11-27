// adopt_find_duplicate: the word as rederive's own code composes it. The seam (selfhost/seams/adopt_find_duplicate.mjs) says how; the module is the live one.
import * as m from '../../cli/lib/adopt.mts';
import { make } from '../seams/adopt_find_duplicate.mjs';
export const adoptFindDuplicate = make(m);
