// The line the editor shows above a language file's binding: bound to its contract as it is now, or what is wrong.
export function bindingLens(status, unit, hashed, short) {
  if (status === 'ok') return { ok: true, title: `✓ bound to ${unit}.sir as it is now` };
  return { ok: false, title: `✗ ${status}${hashed ? ` — ${unit}.sir is now ${short}` : ''}` };
}
