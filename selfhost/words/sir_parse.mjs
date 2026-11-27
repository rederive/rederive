// sir_parse: the word as rederive's own code composes it. The seam (selfhost/seams/sir_parse.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/sir-parse.mjs';
import { make } from '../seams/sir_parse.mjs';
export const sirParse = make(m);
