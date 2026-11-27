// What rdv harden does about asking first: askers read a word's contract for gaps before anything is built from it.
export function askNext(a) {
  if (a.askers <= 0) return 'pass';
  if (a.stage === 'out') return a.askersIn < a.askersOut ? 'wait' : a.asked > 0 ? 'collect' : 'collectAndPass';
  if (a.stage === 'answered' && !a.hardenedSince) return 'pass';
  return a.restarting ? 'stageAsk' : 'pass';
}
