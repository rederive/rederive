// What rdv --require says: whether every held function is at the standing asked for, or how many are below it.
export function readyText(short, total, under, need) {
  const where = under === null ? '' : ` under ${under}`;
  if (short > 0) return `\nNOT READY: ${short} of ${total}${where} below "${need}":`;
  return `\nREADY: all ${total}${where} are at "${need}" or above.`;
}
