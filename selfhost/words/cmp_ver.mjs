// cmp_ver: the word as rederive's own code composes it. The seam (selfhost/seams/cmp_ver.mjs) says how; the module is the live one.
import * as m from '../../cli/features.mjs';
import { make } from '../seams/cmp_ver.mjs';
export const cmpVer = make(m);
