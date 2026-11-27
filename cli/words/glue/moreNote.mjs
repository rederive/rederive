// The line that says a list was cut short: how many more there are and how to see them, or none when all were shown.
export function moreNote(total, shown, indent, how) {
  if (total <= shown) return null;
  return `${indent}…and ${total - shown} more (${how})`;
}
