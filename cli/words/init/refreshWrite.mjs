// What rdv init --refresh does on disk for one file, once it is decided what to do with it.
export function refreshWrite(action, rel, dryRun) {
  if (action === 'refuse') return { baseline: false, write: false, exec: 'no' };
  const tool = rel.startsWith('tools/') && !dryRun;
  if (action === 'current') return { baseline: true, write: false, exec: tool ? 'try' : 'no' };
  return { baseline: true, write: !dryRun, exec: tool ? 'must' : 'no' };
}
