// What rdv lock does, in order: the refusal that stops it, or the steps it takes. Given one name it adds to a function that
// is already locked; given a file and a function it locks that function, which needs something to record its answers from.
export function lockPlan(f) {
  if (f.file === null) return { refusal: f.usage, steps: [] };
  if (f.flagsRefusal !== null) return { refusal: f.flagsRefusal, steps: [] };
  if (f.exp === null) return f.held !== null ? { refusal: null, steps: ['moreForLocked'] } : { refusal: f.fileExists ? f.usage : `Nothing called ${f.file} is locked here.\n${f.usage}`, steps: [] };
  if (!f.more) return { refusal: f.usage, steps: [] };
  return { refusal: null, steps: ['settleContract', 'lockedAgain', 'lockNew'] };
}
