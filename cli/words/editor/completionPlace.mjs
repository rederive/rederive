// Where the cursor stands in a line, for what the editor offers to complete: a directive at the start of a line, a type inside a signature, or a value after a directive's name.
export function completionPlace(line, sigOfPrimary) {
  if (/^[A-Z0-9-]*$/.test(line)) return { place: 'directive', head: null };
  const m = line.match(/^([A-Z][A-Z0-9-]*)\s+\w*$/);
  return { place: sigOfPrimary && /(?::|->|\[|\||,)\s*\w*$/.test(line) ? 'type' : 'value', head: m ? m[1] : null };
}
