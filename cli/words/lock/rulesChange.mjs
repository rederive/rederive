// What recording a word's rules again does to the build it has. Unchanged rules void nothing. Rules that keep every earlier
// rule word for word and only add rules marked EARNED (answers to points) leave the build standing. Anything else is a change:
// the build was graded against the old rules and no longer stands.
export function rulesChange(stands, old, now) {
  if (!stands) return 'changed';
  if (now.length === old.length && now.every((r, k) => r === old[k])) return 'unchanged';
  return old.every((r) => now.includes(r)) && now.length > old.length && now.filter((r) => !old.includes(r)).every((r) => /\bEARNED\b/.test(r)) ? 'earned' : 'changed';
}
