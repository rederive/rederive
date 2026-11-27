// What rdv defs does first: stamp the citations, sync a word's tables, or read the definitions and report on them.
export function defsStart(stamp, restamp, sync) {
  if (stamp || restamp !== null) return ['stamp'];
  if (sync) return ['sync'];
  return ['read'];
}
