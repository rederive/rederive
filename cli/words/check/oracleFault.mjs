// What is wrong with a canonical oracle before anything is graded on it: its vectors do not hash to what the file, or the primary contract, declares.
export function oracleFault(vsha, fileSha, fileShown, primarySha) {
  if (vsha !== fileSha) return `oracle vectors hash ${vsha.slice(0, 12)}…, the file declares ${fileShown.slice(0, 12)}…`;
  if (primarySha && primarySha !== vsha) return `the primary's ORACLE declares ${primarySha.slice(0, 12)}…, the vectors hash ${vsha.slice(0, 12)}…`;
  return null;
}
