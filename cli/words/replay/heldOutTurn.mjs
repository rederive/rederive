// What the held-out check does for a word that changed again since the last commit: ask about it, say it is used up, or say nothing.
export function heldOutTurn(asks, told, limit) {
  const n = asks ?? 0;
  if (n < limit) return 'due';
  return told ? 'silent' : 'spent';
}
