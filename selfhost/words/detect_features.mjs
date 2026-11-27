// detect_features: the word as rederive's own code composes it. The seam (selfhost/seams/detect_features.mjs) says how; the module is the live one.
import * as m from '../../cli/features.mjs';
import { make } from '../seams/detect_features.mjs';
export const detectFeatures = make(m);
