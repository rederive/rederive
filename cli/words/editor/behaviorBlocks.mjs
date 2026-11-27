// The folds the editor offers for a contract's rules as a whole: from each BEHAVIOR line to the last rule under it, and where in the list each belongs.
export function behaviorBlocks(items) {
  const out = []; let block = null;
  [...items, { name: '', start: 0, end: 0 }].forEach((d, i) => {
    if (d.name === 'BEHAVIOR') block = { startLine: d.start, endLine: d.end };
    else if (/^R\d+$/.test(d.name) && block) block.endLine = d.end;
    else if (block) { if (block.endLine > block.startLine) out.push({ after: i, startLine: block.startLine, endLine: block.endLine }); block = null; }
  });
  return out;
}
