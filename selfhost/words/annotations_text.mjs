// annotations_text: the word as rederive's own code composes it. The seam (selfhost/seams/annotations_text.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/annotations_text.mjs';
export const annotationsText = make(m);
