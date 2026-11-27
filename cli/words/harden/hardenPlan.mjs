// What rdv harden does next for one word, from what it found on disk and which hardening steps the project has on.
import { hardenRestarts } from './hardenRestarts.mjs';
import { hardenAllIn } from './hardenAllIn.mjs';
import { hardenNext } from './hardenNext.mjs';
export function hardenPlan(facts, attack, audit) {
  return hardenNext(facts.stage, hardenRestarts(facts), hardenAllIn(facts, attack, audit), facts.settling, attack, audit);
}
