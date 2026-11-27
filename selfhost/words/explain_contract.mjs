// explain_contract: the word as rederive's own code composes it. The seam (selfhost/seams/explain_contract.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/explain.mjs';
import { make } from '../seams/explain_contract.mjs';
export const explainContract = make(m);
