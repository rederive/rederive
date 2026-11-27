// escape_markers: the word as rederive's own code composes it. The seam (selfhost/seams/escape_markers.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/canon.mjs';
import { make } from '../seams/escape_markers.mjs';
export const escapeMarkers = make(m);
