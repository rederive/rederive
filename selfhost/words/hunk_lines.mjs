// hunk_lines: the word as rederive's own code composes it. The seam (selfhost/seams/hunk_lines.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/hunk_lines.mjs';
export const hunkLines = make(m);
