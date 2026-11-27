// What a graded build comes to: it is verified when at least two independent builds matched every answer. When it is not,
// what is said first, what is said after the builds that differ are listed, and, for a word that had a build before, that
// the earlier build is withdrawn.
export function buildVerdict(f) {
  if (f.exact >= 2) return { verified: true, opening: null, closing: [] };
  const tighten = `Builders that follow the same rules and still disagree mean the rules leave room for two readings. Tighten the rule that covers those inputs and build again. A rule added because of this carries where it came from: EARNED round-${f.round ?? 1} <the input it settles>. Do not fix a builder's file by hand.`;
  return { verified: false, opening: `\nNOT VERIFIED. ${f.exact} of ${f.rooms} builds matched every answer; at least two must. Nothing was installed.`,
    closing: f.wasBuilt ? [tighten, `The earlier build of ${f.name} no longer matches what is recorded, so it and the passes and audits that rested on it are withdrawn. It is a draft until it is built again.`] : [tighten] };
}
