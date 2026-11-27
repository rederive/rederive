// Whether the text before the cursor is waiting for the name of a rule, so the editor offers the contract's rules.
export function ruleNameExpected(line) {
  return /\b(?:CITED|EARNED)\s+(?:[\w-]*\s+)?R?\d*$/.test(line) || (/\bR\d*$/.test(line) && /\b(?:CITED|MECHANISM)\b/.test(line));
}
