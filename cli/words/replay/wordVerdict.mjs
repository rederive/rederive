// The one answer the remote verifier gives for a word: yes, no, or refused.
export function wordVerdict(baseFailed, headFailed, compared, differ) {
  if (baseFailed) return 'refused';
  if (headFailed) return 'no';
  return !compared ? 'refused' : differ ? 'no' : 'yes';
}
