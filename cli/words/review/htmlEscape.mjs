// Contract text made safe to put in a GitHub comment: the three characters that could start markup are written as entities.
export function htmlEscape(s) {
  return s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
}
