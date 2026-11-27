// How rdv check shows the rung a language variant earned: its tone, and a note when the bundle claims another rung.
export function rungCell(rung, claimed) {
  const tone = rung === 'harness-verified' ? 'good' : rung === 'spec-only' ? 'dim' : 'bad';
  if (!claimed || claimed === rung) return { tone, note: '' };
  return { tone, note: ` (bundle claims ${claimed}${claimed === 'cross-verified' || claimed === 'oracle-anchored' ? '; this rdv checks up to harness-verified' : ''})` };
}
