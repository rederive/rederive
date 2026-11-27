// parse_wire: the word as rederive's own code composes it. The seam (selfhost/seams/parse_wire.mjs) says how; the module is the live one.
import * as m from '../../cli/lang/rust.mjs';
import { make } from '../seams/parse_wire.mjs';
export const parseWire = make(m);
