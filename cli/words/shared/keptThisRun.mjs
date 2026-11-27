// May something worked out earlier in this run be used again? Only for the same project, and only while rdv has written nothing since.
export function keptThisRun(kept, root, writes) {
  return kept !== null && kept.root === root && kept.writes === writes;
}
