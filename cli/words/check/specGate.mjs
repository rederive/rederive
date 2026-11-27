// Whether this rdv can check a bundle by the spec version and features it declares, and the label rdv check shows for it.
export function specGate(g) {
  if (g.version === null) return { ok: true, tone: 'dim', label: 'spec v0.1 (legacy/unstamped)', missing: [], reason: null };
  if (!g.wellFormed) return { ok: false, tone: 'red', label: 'malformed specVersion', missing: [], reason: `malformed specVersion ${g.shown} (expected <digits>(.<digits>)*)` };
  const missing = g.declared.filter((f) => !g.implemented.includes(f));
  if (g.declared.length && missing.length) return { ok: false, tone: 'red', label: `needs ${missing.join(', ')}`, missing, reason: null };
  if (g.declared.length) return { ok: true, tone: 'dim', label: `spec v${g.version} (features: ${g.declared.join(', ')})`, missing: [], reason: null };
  if (g.newer) return { ok: false, tone: 'red', label: `spec v${g.version} > rdv ${g.supported}`, missing: [], reason: null };
  return { ok: true, tone: 'dim', label: `spec v${g.version}`, missing: [], reason: null };
}
