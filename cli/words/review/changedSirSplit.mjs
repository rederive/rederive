// Which changed SIR files the review reads as contracts, and which are language files changed without their contract.
export function changedSirSplit(files) {
  const paths = files.map((f) => f.path); const primaries = [], langOnly = [];
  for (const f of files) { if (f.primary === null) primaries.push(f.path); else if (!paths.includes(f.primary)) langOnly.push(f.path); }
  return { primaries, langOnly };
}
