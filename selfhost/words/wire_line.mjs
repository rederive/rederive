// wire_line: the word as rederive's own code composes it. The seam (selfhost/seams/wire_line.mjs) says how; the module is the live one.
import * as m from '../../cli/lang/rust.mjs';
import { make } from '../seams/wire_line.mjs';
export const wireLine = make(m);
