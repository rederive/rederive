// How rdv check ends: verified, verified for the named languages only, or failed, with its closing line and exit code.
export function checkVerdict(c) {
  if (c.only !== null && c.skipped.length && c.ok) return { tone: 'partial', text: `\n  VERIFIED FOR ${c.only.map((l) => 'lang:' + l).join(', ')} ONLY — ${c.skipped.join(', ')} NOT CHECKED. Drop --lang (with every toolchain installed) for the full check.`, code: 0 };
  if (c.ok) return { tone: 'verified', text: '\n  ALL UNITS VERIFIED — shipped src matches its contract.', code: 0 };
  return { tone: 'failed', text: `\n  VERIFICATION FAILED — do not trust this src; ${c.v05 ? 're-derive it from its contract with the sir-factory loop (sir-factory prepare → blind emitters → sir-factory grade → pack-v05)' : `rebuild with: rdv resynth ${c.dirShown}`}`, code: 1 };
}
