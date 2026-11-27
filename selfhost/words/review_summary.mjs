// review_summary: the word as rederive's own code composes it. The seam (selfhost/seams/review_summary.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/review_summary.mjs';
export const reviewSummary = make(m);
