// f64_from_bits: the word as rederive's own code composes it. The seam (selfhost/seams/f64_from_bits.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/canon.mjs';
import { make } from '../seams/f64_from_bits.mjs';
export const f64FromBits = make(m);
