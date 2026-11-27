// The steps rdv check takes for a bundle, in order: halt on the languages asked for, halt on what the bundle needs, or check every unit and give the verdict.
export function checkSteps(langHalt, specOk) {
  if (langHalt !== null) return ['bareHead', 'haltLang'];
  return specOk ? ['head', 'units', 'verdict'] : ['head', 'haltSpec'];
}
