import { buildVerdict } from './buildVerdict.mjs';
// What rdv build --grade does once every builder's file has been graded: whether it is verified and what is said when it is
// not (the word buildVerdict), the steps that follow, in order, and the exit code. Verified code that was built where it
// stands stays there; otherwise the winning file is installed. A build that was verified before and is not now is withdrawn.
export function buildAfter(f, keep) {
  const v = buildVerdict(f);
  const yes = { true: ['keepInPlace', 'sayAsked'], false: ['install', 'sayAsked'] };
  const no = { true: ['sayNotVerified', 'withdrawBuild', 'sayAsked'], false: ['sayNotVerified', 'sayAsked'] };
  return { verified: v.verified, opening: v.opening, closing: v.closing, steps: { true: yes[keep], false: no[f.wasBuilt] }[v.verified], exit: { true: 0, false: 1 }[v.verified] };
}
