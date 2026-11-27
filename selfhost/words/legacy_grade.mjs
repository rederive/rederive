// legacy_grade: the word as rederive's own code composes it. The seam (selfhost/seams/legacy_grade.mjs) says how; the module is the live one.
import * as m from '../../cli/verdict.mts';
import { make } from '../seams/legacy_grade.mjs';
export const legacyGrade = make(m);
