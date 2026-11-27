// git_line: the word as rederive's own code composes it. The seam (selfhost/seams/git_line.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/git_line.mjs';
export const gitLine = make(m);
