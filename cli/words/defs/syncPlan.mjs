// The steps rdv defs --sync takes: show its usage when the word is not held, say its tables are in step, refuse a word with no rules file to write to, or rewrite the file and say so.
export function syncPlan(held, drift, rulesFile) {
  if (!held) return ['refuseUsage'];
  if (drift === 0) return ['sayInStep'];
  if (!rulesFile) return ['refuseNoRules'];
  return ['rewrite', 'saySynced'];
}
