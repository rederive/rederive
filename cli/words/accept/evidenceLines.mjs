// The lines of a word's receipt that the review page shows as its evidence.
export function evidenceLines(receipt) {
  return receipt.split('\n').map((l) => l.trim()).filter((l) => /^(Built \d|Adversarial passes:|Audits:|Held by:|Points:|Complete:|Anchor:)/.test(l));
}
