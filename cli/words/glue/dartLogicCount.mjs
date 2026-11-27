// How much a piece of Dart code decides and calculates, counted from its text: the Dart side of the measure rdv keeps of logic
// that is in no word. Comments and strings are already blanked (dartPlainCode) and the code is laid out as the formatter lays it
// out, which is what lets a conditional be told from a nullable type and a comparison from a type argument without a parser.
// It counts what the JavaScript measure counts: if, case, && || ??, a conditional, a comparison; arithmetic with a constant
// other than 0 or 1, and a call into math.
const SIGNS = ['>>>=', '>>>', '<<=', '>>=', '==', '!=', '<=', '>=', '=>', '<<', '>>', '=', '<', '>', '!'];   // longest first
const COMPARES = ['==', '!=', '<=', '>='];
const NUMBER = /^(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)$/;
const constant = (run) => NUMBER.test(run) && Number(run) !== 0 && Number(run) !== 1;
export function dartLogicCount(code) {
  const count = (re) => (code.match(re) ?? []).length;
  let decisions = count(/(?<![A-Za-z0-9_$])(?:if|case)(?![A-Za-z0-9_$])/g) + count(/&&/g) + count(/\|\|/g);
  decisions += count(/\?\?(?!=)/g);
  decisions += count(/(?<=[ \t\n\r])(?<!\?)\?(?!\?)(?=[ \t\n\r])/g);
  // comparisons: each run of the characters = < > ! is read from the left, taking at each place the longest sign Dart has that fits,
  // as a compiler reads them; a comparison sign counts, and so does an angle bracket that is a whole run with white space on both sides
  for (const m of code.matchAll(/[=<>!]+/g)) { const run = m[0];
    for (let k = 0; k < run.length;) { const sign = SIGNS.find((t) => run.startsWith(t, k)); if (COMPARES.includes(sign)) decisions++; k += sign.length; }
    if ((run === '<' || run === '>') && /[ \t\n\r]/.test(code[m.index - 1] ?? '') && /[ \t\n\r]/.test(code[m.index + 1] ?? '')) decisions++; }
  let calculations = count(/(?<![A-Za-z0-9_$])math\.[A-Za-z0-9_$]+\(/g);
  // each arithmetic sign is looked at on its own: what stands to its right, and (unless it assigns) what stands to its left
  for (const m of code.matchAll(/(?<=[ \t\n\r])(~\/|[-+*\/%])(=?)(?=[ \t\n\r])/g)) {
    const right = code.slice(m.index + m[0].length).match(/^[ \t\n\r]+-?([A-Za-z0-9_$.]*)/)[1];
    const left = m[2] === '' ? code.slice(0, m.index).match(/([A-Za-z0-9_$.]*)[ \t\n\r]+$/)[1] : '';
    if (constant(right) || constant(left)) calculations++; }
  return { decisions, calculations };
}
