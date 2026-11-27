// Why rdv resynth cannot rebuild a bundle: it is a v0.5 bundle, or a unit has no single spec, oracle and source. None when it can.
export function resynthHalt(v05, units) {
  if (v05) return 'resynth of v0.5 language variants is not supported in this rdv yet — re-derive with sir-factory (prepare → emit → grade → pack-v05); `rdv check` verifies it';
  const odd = units.find((u) => !u.spec || !u.oracle || !u.src);
  return odd ? `unit '${odd.name}' has no single spec/oracle/src to rebuild (a variants-only unit) — resynth is not supported for it in this rdv; \`rdv check\` verifies it` : null;
}
