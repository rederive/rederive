// What running two calls shows when the contract says they answer the same, or differently, and the answer itself cannot be written down.
export function otherCaseVerdict(c) {
  const equal = c.threw || c.otherThrew ? c.threw && c.otherThrew : c.sameJson;
  return {
    text: `${c.text} Run on ${c.input} and on ${c.other}, the code gives ${equal ? 'the same answer' : 'two different answers'}; the contract was read as giving ${c.wantSame ? 'the same' : 'different ones'}.`,
    same: equal === c.wantSame,
  };
}
