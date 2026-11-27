// Where "go to definition" leads from the cursor in a SIR file: a rule, the contract, its test file, its carried data, or nowhere.
export function definitionKind(onRule, role, holder) {
  if (onRule) return 'rule';
  const language = role === 'language';
  if (language && ['PRIMARY-SHA256', 'UNIT'].includes(holder)) return 'primary';
  if (holder === 'ORACLE') return 'oracle';
  return language && holder === 'CARRIED' ? 'carried' : 'none';
}
