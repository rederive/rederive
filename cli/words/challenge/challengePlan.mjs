// What rdv challenge does, in order, for the mode it was run in: the refusal that stops it, or the steps it takes. Staging
// adversaries needs only a build to attack; grading needs adversaries staged, something written by at least one of them, and
// two builds still on disk to compare.
export function challengePlan(f) {
  if (f.refusal !== null) return { refusal: f.refusal, steps: [] };
  if (f.mode === 'stage') return { refusal: null, steps: ['stageAdversaries'] };
  if (!f.staged) return { refusal: `No adversaries are staged for ${f.name}. First: rdv challenge ${f.name}`, steps: [] };
  if (f.wrote < 1) return { refusal: 'No adversary has written anything yet.', steps: [] };
  if (f.builds < 2) return { refusal: 'Fewer than two of the builds are still on disk, so there is nothing to compare. Build it again (rdv build …) and then challenge it.', steps: [] };
  return { refusal: null, steps: ['setAsideOutside', 'runAttacks', 'followUp'] };
}
