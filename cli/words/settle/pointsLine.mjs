// The one line a receipt says about a word's points. Empty when none were raised.
export function pointsLine(t) {
  if (t.all === 0) return '';
  return `${t.all} point(s) were raised by builders and adversaries: ${t.settled} settled by the contract, ${t.person} put to the person${t.waiting ? ` (${t.waiting} not yet answered)` : ''}, ${t.open} open.`;
}
