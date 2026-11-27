// The project's effort setting as one run of rdv harden asked for it with --effort: unchanged when nothing was asked; with
// every word counted as small for "small" and no word counted as small for "full". none for anything else asked.
export function effortAsked(asked, effort) {
  if (asked === null) return effort;
  if (asked === 'small') return { ...effort, smallUpTo: 0 };
  return asked === 'full' ? { ...effort, smallUpTo: -1 } : null;
}
