// tree_sha: the word as rederive's own code composes it. The seam (selfhost/seams/tree_sha.mjs) says how; the module is the live one.
import * as m from '../../cli/tree-sha.mjs';
import { make } from '../seams/tree_sha.mjs';
export const treeSha = make(m);
