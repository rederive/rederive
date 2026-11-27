// lint_transcription: the word as rederive's own code composes it. The seam (selfhost/seams/lint_transcription.mjs) says how; the module is the live one.
import * as m from '../../cli/sir/v05.mjs';
import { make } from '../seams/lint_transcription.mjs';
export const lintTranscription = make(m);
