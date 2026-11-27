// Why a function cannot be locked on the answers captured for it: the first of four refusals that applies, in the order rdv lock tries them. None when none does.
import { hostRefusal } from './hostRefusal.mjs';
import { lockFitRefusal } from './lockFitRefusal.mjs';
import { lockFewRefusal } from './lockFewRefusal.mjs';
import { asideRefusal } from './asideRefusal.mjs';
export function lockAnswersRefusal(f) {
  const all = [hostRefusal(f.name, f.fits, f.hostLang, f.lang), lockFitRefusal(f.fit), lockFewRefusal(f.few), asideRefusal(f.name, f.aside, f.recorded, f.total, f.asideWhy)];
  return all.find((x) => x !== null) ?? null;
}
