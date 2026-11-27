// binding_of: the word as rederive's own code composes it. The seam (selfhost/seams/binding_of.mjs) says how; the module is the live one.
import * as m from '../../cli/lsp/analyze.mjs';
import { make } from '../seams/binding_of.mjs';
export const bindingOf = make(m);
