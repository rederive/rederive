// check_carried: the word as rederive's own code composes it. The seam (selfhost/seams/check_carried.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/check_carried.mjs';
export const checkCarried = make(m);
