// What rdv's hook does, in order, when a session starts or a turn ends: the steps to take, or none when the event is neither
// (an edit, a shell command), which is the word hookEditSteps's to answer. A project that said off is told nothing at the
// start; a turn that was already stopped once is not stopped again, except by the held-out check in a project that builds.
export function hookEventSteps(f) {
  if (f.event === 'SessionStart') return f.mode === 'off' ? [] : f.builds ? ['findRdv', 'shapeStart', 'sayStart'] : ['findRdv', 'sayStart'];
  if (f.event !== 'Stop') return null;
  if (f.active) return f.builds ? ['heldOutAlone'] : [];
  return f.builds ? ['locksChanged', 'shapeWorse', 'handPort', 'heldOut', 'sayStop'] : ['locksChanged', 'sayStop'];
}
