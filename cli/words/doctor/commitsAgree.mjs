// Whether two commits of rdv can be told apart: they agree unless both are known and differ.
export function commitsAgree(lockCommit, liveCommit) {
  return lockCommit === null || lockCommit === 'unknown' || lockCommit === 'unknown@unknown'
    || liveCommit === null || liveCommit === 'unknown' || liveCommit === 'unknown@unknown' || lockCommit === liveCommit;
}
