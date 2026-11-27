// The steps rdv defs --stamp and --restamp take: refuse a name no definition has, say there is nothing to fingerprint, or rewrite the definitions files and say what was stamped.
export function stampPlan(restamp, known, todo) {
  if (restamp !== null && !known) return ['refuseUnknown'];
  if (todo === 0) return [restamp !== null ? 'sayNothingToRestamp' : 'sayAllStamped'];
  return ['rewrite', 'sayEach', restamp !== null ? 'sayRestamped' : 'sayStamped'];
}
