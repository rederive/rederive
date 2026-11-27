// The one thing rdv does for a command that goes ahead: named after its route, with rdv resynth split into preparing and applying.
export function mainStep(route, apply) {
  if (route !== 'resynth') return route;
  return apply ? 'resynthApply' : 'resynthPrepare';
}
