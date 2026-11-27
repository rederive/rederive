// The rung a language variant earns in rdv check, from its binding, its type check and its held-out answers.
export function langRung(binding, typeCheck, full) {
  if (!binding.ok) return 'none';
  if (typeCheck !== null && !typeCheck.ok) return 'none';
  if (full) return 'harness-verified';
  return typeCheck === null ? 'none' : 'type-checked';
}
