// What rdv check prints when it halts on a bundle it cannot verify: why, what to do about it, and the command that checks what this machine can.
import { gateWhy } from './gateWhy.mjs';
import { haltWhy } from './haltWhy.mjs';
import { haltAdvice } from './haltAdvice.mjs';
export function specHalt(h) {
  const lacks = gateWhy({ missing: h.missing, languages: h.languages, toolchains: h.toolchains, hints: h.hints, implemented: h.implemented, harnessed: h.harnessed });
  const why = haltWhy(lacks, h.reason, h.specVersion, h.supportedSpec, h.implemented);
  const advice = haltAdvice(h.toolchains, h.languages, h.missing, h.carried, h.dirShown);
  return { halted: `\n  HALTED — ${why}. ${advice.advice}.`, orCheck: advice.orCheck };
}
