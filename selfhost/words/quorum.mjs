// quorum: the word as rederive's own code composes it. The seam (selfhost/seams/quorum.mjs) says how; the module is the live one.
import * as m from '../../cli/verdict.mts';
import { make } from '../seams/quorum.mjs';
export const quorum = make(m);
