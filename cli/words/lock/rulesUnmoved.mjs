// Whether a rules file handed to rdv relock holds the rules the word already has. A changed answer needs a changed rule, so
// such a file records nothing. A file with no rules at all counts as unmoved.
export function rulesUnmoved(now, old, nowDigest, oldDigest) {
  if (!now.length) return true;
  if (oldDigest) return nowDigest === oldDigest;
  return now.length === old.length && now.every((r, k) => r === old[k]);
}
