// What rdv does with its arguments: the command they name, how it ends at once when they are at fault or ask for help, and otherwise the step to run.
import { rdvRoute } from './rdvRoute.mjs';
import { initArgsCheck } from './initArgsCheck.mjs';
import { initArgsEnding } from './initArgsEnding.mjs';
import { checkLangs } from './checkLangs.mjs';
import { langsEnding } from './langsEnding.mjs';
import { reviewFault } from './reviewFault.mjs';
import { faultEnding } from './faultEnding.mjs';
import { guardArgsEnding } from './guardArgsEnding.mjs';
import { rdvHelpEnd } from './rdvHelpEnd.mjs';
import { helpEnding } from './helpEnding.mjs';
import { mainStep } from './mainStep.mjs';
export function mainPlan(f) {
  const route = rdvRoute(f.cmd, f.ready, f.lockCommands);
  const endings = {
    init: initArgsEnding(initArgsCheck(f.initArgv, f.initFlags, f.initValueFlags)),
    check: langsEnding(checkLangs(f.langGiven, f.langValue)),
    review: faultEnding(reviewFault(f.base, f.format, f.failOn)),
    guard: guardArgsEnding(f.guardBase, f.guardHead),
    help: helpEnding(rdvHelpEnd(f.cmd, f.all)),
  };
  return { route, ending: Object.hasOwn(endings, route) ? endings[route] : null, step: mainStep(route, f.apply) };
}
