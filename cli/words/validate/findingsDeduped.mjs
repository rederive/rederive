// The errors a validation reports, each once: a later error with the same code, the same place and the same line as an earlier one is left out.
export function findingsDeduped(errors) {
  const seen = new Set();
  return errors.filter((e) => { const k = `${e.code}|${e.where}|${e.line}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
