// hash_ok: the word as rederive's own code composes it. The seam (selfhost/seams/hash_ok.mjs) says how; the module is the live one.
import * as m from '../../cli/verdict.mts';
import { make } from '../seams/hash_ok.mjs';
export const hashOk = make(m);
