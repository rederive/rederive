// The line of a receipt that says whether every input a word can be given is recorded.
export function domainLine(dom) {
  return dom === null ? null : dom.missing.length === 0 ? `  Complete: ${dom.all === 1 ? 'this is the only input' : `these are all ${dom.all} of the inputs`} it can be given. Nothing it does is unrecorded.`
    : `  It can be given ${dom.all} different inputs in all, and ${dom.missing.length} of them ${dom.missing.length === 1 ? 'is' : 'are'} not recorded: ${dom.missing.slice(0, 4).map((r) => JSON.stringify(r)).join('  ')}${dom.missing.length > 4 ? '  …' : ''}`;
}
