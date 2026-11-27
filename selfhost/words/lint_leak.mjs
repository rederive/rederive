// lint_leak: the word as rederive's own code composes it. The seam (selfhost/seams/lint_leak.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/lint_leak.mjs';
export const lintLeak = make(m);
