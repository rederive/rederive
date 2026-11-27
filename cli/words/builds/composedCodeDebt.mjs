// The contract debt of a held composition whose own code does not keep to being one: not written out, a word not called, a change or too many decisions of its own.
export function composedCodeDebt(c) {
  const made = c.words.join(' and ');
  if (!c.written) return [`its contract says it is made of ${made}, and ${c.source} does not write ${c.symbol} out as a function that calls them (it is produced by something else). A composition's code is the calls themselves: write it so`];
  const out = [];
  if (c.absent.length) out.push(`its contract says it is made of ${made}, and its code (${c.source}) does not call ${c.absent.join(' or ')}. Either the code calls the word, or the contract does not name it`);
  if (c.changes.length) out.push(`it is a composition and its code changes ${c.changes.join(' and ')} itself. A composition has no footprint of its own: move the change into a word, whose contract then says what it changes (STATE)`);
  if (c.orphanState !== null) out.push(`it is recorded as changing its argument ${c.orphanState}, and none of the words it is made of (${c.words.join(', ')}) changes anything. Either a word that changes it is missing from DEPENDS-ON, or the change happens outside the words`);
  if (c.decisions > c.cap) out.push(`it is a composition and its code decides ${c.decisions} times. ${c.capIsProject ? `This project lets a composition decide ${c.allowance} (.rederive/config.json, composition.decisions)` : `It was built to decide ${c.allowance}`}: move the deciding into a word of its own and call it, or build it at a looser setting and have the word say so (rdv build ${c.name} --decisions ${c.decisions})`);
  return out;
}
