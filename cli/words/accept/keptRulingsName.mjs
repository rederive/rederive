// The name of the file a rulings text is kept in: one for each page of a day, so a second never writes over the first.
export function keptRulingsName(date, n) {
  return `rulings-${date}${n > 1 ? `-${n}` : ''}.txt`;
}
