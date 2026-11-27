// directive: the word as rederive's own code composes it. The seam (selfhost/seams/directive.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/directive.mjs';
export const directive = make(m);
