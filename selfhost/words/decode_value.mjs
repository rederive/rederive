// decode_value: the word as rederive's own code composes it. The seam (selfhost/seams/decode_value.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/canon.mjs';
import { make } from '../seams/decode_value.mjs';
export const decodeValue = make(m);
