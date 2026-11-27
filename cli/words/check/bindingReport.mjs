// Whether a language file is bound to its unit's primary contract, and what rdv check reports about it.
export function bindingReport(declared, lang, bound, primary, pinned, pinnedShown) {
  if (declared !== lang) return { ok: false, report: `LANG ${declared} ≠ ${lang}` };
  if (bound !== primary) return { ok: false, report: `STALE: bound to ${String(bound).slice(0, 12)}…, primary is ${primary.slice(0, 12)}…` };
  if (pinned !== primary) return { ok: false, report: `manifest primarySha256 ${pinnedShown.slice(0, 12)}… ≠ primary ${primary.slice(0, 12)}…` };
  return { ok: true, report: `bound to primary ${primary.slice(0, 12)}…` };
}
