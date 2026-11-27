// legacy_print_sha: the word as rederive's own code composes it. The seam (selfhost/seams/legacy_print_sha.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/legacy-print.mjs';
import { make } from '../seams/legacy_print_sha.mjs';
export const legacyPrintSha = make(m);
