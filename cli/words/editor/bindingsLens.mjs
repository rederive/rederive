// The line the editor shows above a contract about its language files: each language with a tick, or a cross and what is wrong.
export function bindingsLens(parts) {
  return { ok: parts.every((p) => p.status === 'ok'), title: 'bindings: ' + parts.map((p) => `${p.lang} ${p.status === 'ok' ? '✓' : '✗ ' + p.status}`).join(' · ') };
}
