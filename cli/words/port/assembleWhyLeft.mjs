// Why a word is left out of an assembled package: not ported, not verified, its graded file gone, or its contract changed since; none when it goes in.
export function assembleWhyLeft(p) {
  if (!p.verified) return p.ported ? 'notVerified' : 'notPorted';
  if (!p.fileHere) return 'fileGone';
  if (p.stagedSha !== p.contractSha) return 'contractChanged';
  return null;
}
