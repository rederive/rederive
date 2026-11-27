// escape_property: the word as rederive's own code composes it. The seam (selfhost/seams/escape_property.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/pr-review.mjs';
import { make } from '../seams/escape_property.mjs';
export const escapeProperty = make(m);
