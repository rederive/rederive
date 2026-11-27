// oracle_diff: the word as rederive's own code composes it. The seam (selfhost/seams/oracle_diff.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/explain.mjs';
import { make } from '../seams/oracle_diff.mjs';
export const oracleDiff = make(m);
