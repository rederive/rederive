// The line the editor shows above a contract's ORACLE line: how many tests and that the hash matches, or what is wrong.
export function oracleLens(status, frozen, heldout) {
  if (status === 'ok') return { ok: true, title: `✓ oracle: ${frozen} frozen + ${heldout} held-out · hash matches` };
  return { ok: false, title: `✗ oracle: ${status}` };
}
