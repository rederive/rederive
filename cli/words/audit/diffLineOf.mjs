// One line of a differ's file (audit/differences.txt), read for what it is: the line NONE, the start of a difference
// (CODE-ONLY, CONTRACT-ONLY or DISAGREE with its sentence), the contract refusing (EXPECT-THROW in either spelling), or a
// line of a case to run (INPUT, EXPECT, SAME-AS, DIFFERENT-FROM with what follows). A line may be more than one of these.
export function diffLineOf(l) {
  const m = l.match(/^(CODE-ONLY|CONTRACT-ONLY|DISAGREE)\s*:\s*(.+)$/s);   // s: a case may hold a raw line separator (U+2028), which '.' alone does not match
  const x = l.match(/^(INPUT|EXPECT|SAME-AS|DIFFERENT-FROM)(?:\s*:\s*|\s+(?=[\[{"\d-]|true|false|null))(.+)$/s);
  return { none: l === 'NONE', kind: m ? m[1] : null, text: m ? m[2] : null, throws: l === 'EXPECT-THROW' || /^EXPECT\s*:\s*EXPECT-THROW$/.test(l), key: x ? x[1] : null, value: x ? x[2] : null };
}
