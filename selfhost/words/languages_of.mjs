// languages_of: the word as rederive's own code composes it. The seam (selfhost/seams/languages_of.mjs) says how; the module is the live one.
import * as m from '../../cli/features.mjs';
import { make } from '../seams/languages_of.mjs';
export const languagesOf = make(m);
