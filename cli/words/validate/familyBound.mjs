// How one language file of a family stands against its primary contract: whether it is stale or bound by the old hash, and the errors to report for its binding and its LANG line.
export function familyBound(f) {
  const legacyBinding = f.bound !== f.primarySha && f.bound === f.legacySha;
  const stale = f.bound !== f.primarySha && !legacyBinding;
  const errors = [];
  if (f.bound === null) errors.push(`${f.file}: no PRIMARY-SHA256 binding`);
  else if (legacyBinding) errors.push(`${f.file}: LEGACY BINDING — bound to the pre-2026-10-26 print hash, which does not cover every character of the primary (an edit there after binding is invisible to it); re-bind it`);
  else if (stale) errors.push(`${f.file}: STALE — bound to ${f.bound.slice(0, 12)}…, primary is ${f.primarySha.slice(0, 12)}… (declared, not a claim)`);
  if (f.declared !== f.lang) errors.push(`${f.file}: LANG ${f.declared} ≠ filename language ${f.lang}`);
  return { stale, legacyBinding, errors };
}
