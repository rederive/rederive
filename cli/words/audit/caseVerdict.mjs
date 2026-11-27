// What running a claimed difference's case shows: what the code did on it, what the contract was read as saying, and whether the two agree.
export function caseVerdict(c) {
  const says = c.threw ? `refuses (${c.said})` : `answers ${c.said}`;
  if (c.expect === 'none') return { text: `${c.text} Run on ${c.input}, the code ${says}.`, same: null };
  if (c.expect === 'throws') return { text: `${c.text} Run on ${c.input}, the code ${says}; the contract was read as refusing.`, same: c.threw };
  return { text: `${c.text} Run on ${c.input}, the code ${says}; the contract was read as answering ${c.expectShown}.`, same: !c.threw && c.gotJson === c.expectJson };
}
