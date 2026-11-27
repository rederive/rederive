// The last line of rdv locks: how many of the locked functions still match.
export function locksTally(matching, total, quiet) {
  return `${quiet ? '' : '\n'}${matching} of ${total} locked function(s) still match.`;
}
