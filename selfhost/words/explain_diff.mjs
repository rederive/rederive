// explain_diff: the word as rederive's own code composes it. The seam (selfhost/seams/explain_diff.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/explain.mjs';
import { make } from '../seams/explain_diff.mjs';
export const explainDiff = make(m);
