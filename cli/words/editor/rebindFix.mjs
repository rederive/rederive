// The editor's quick fix for a language file whose binding is stale, legacy or missing: write the contract's present hash.
export function rebindFix(d) {
  if (!d.primarySha) return null;
  const short = d.primarySha.slice(0, 12) + '…';
  if (d.code === 'E_UNBOUND') return { title: `Bind to ${d.unit}.sir (${short})`, range: { start: { line: d.line + 1, character: 0 }, end: { line: d.line + 1, character: 0 } }, newText: `PRIMARY-SHA256 ${d.primarySha}\n` };
  if (d.code !== 'E_STALE_BINDING' && d.code !== 'E_LEGACY_BINDING') return null;
  const m = d.text.match(/[0-9a-f]{64}/);
  if (!m) return null;
  return { title: `Re-bind to ${d.unit}.sir as it is now (${short}) — after reviewing this file against it`, range: { start: { line: d.line, character: m.index }, end: { line: d.line, character: m.index + 64 } }, newText: d.primarySha };
}
