// Why a word's recorded answers cannot be trusted as they stand, or null when their fingerprints agree.
export function tamperedWhy(computed, recorded, declared) {
  if (computed !== recorded) return 'the recorded answers were edited by hand (their fingerprint no longer matches)';
  return declared !== recorded ? 'the contract and its recorded answers disagree about the fingerprint' : null;
}
