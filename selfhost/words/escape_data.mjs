// escape_data: the word as rederive's own code composes it. The seam (selfhost/seams/escape_data.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/escape_data.mjs';
export const escapeData = make(m);
