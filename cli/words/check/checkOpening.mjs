// Why rdv check cannot open a bundle for the languages asked for; none when no languages were named or the bundle carries them all.
import { langOnlyHalt } from './langOnlyHalt.mjs';
export function checkOpening(only, carried) {
  return only === null ? null : langOnlyHalt(only, carried);
}
