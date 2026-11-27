// A text made fit for one line of a contract: every run of white space becomes one space, a number sign standing alone
// becomes "No." (a line that begins with one would read as a comment), and the white space at the ends is removed.
export function oneLine(t) {
  return t.replace(/\s+/g, ' ').replace(/(^|\s)#(?=\s|$)/g, '$1No.').trim();
}
