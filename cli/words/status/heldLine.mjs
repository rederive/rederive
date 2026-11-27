// The line of rdv's status that says how many functions are held and how many of them have changed.
export function heldLine(held, changed) {
  return `\n${held} held function(s): ${changed > 0 ? `${changed} changed` : 'all still do what they did'}.\n`;
}
