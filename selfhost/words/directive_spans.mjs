// directive_spans: the word as rederive's own code composes it. The seam (selfhost/seams/directive_spans.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/directive_spans.mjs';
export const directiveSpans = make(m);
