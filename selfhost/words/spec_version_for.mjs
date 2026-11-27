// spec_version_for: the word as rederive's own code composes it. The seam (selfhost/seams/spec_version_for.mjs) says how; the module is the live one.
import * as m from '../../cli/features.mjs';
import { make } from '../seams/spec_version_for.mjs';
export const specVersionFor = make(m);
