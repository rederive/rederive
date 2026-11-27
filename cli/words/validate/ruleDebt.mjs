// The contract debt one rule carries by its size: too long to say one thing, or a table of values written out in prose.
export function ruleDebt(name, length, numbers, tableHeld) {
  const out = [];
  if (length > 900) out.push({ code: 'W_OVERSIZED_RULE', msg: `${name} is ${length} characters long. One rule says one thing: split it` });
  if (numbers >= 10 && !tableHeld) out.push({ code: 'W_PROSE_TABLE', msg: `${name} carries a table of values in prose (${numbers} numbers). Put the data in a TABLE or PINNED line and have the rule refer to it` });
  return out;
}
