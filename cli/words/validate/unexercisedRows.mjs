// The contract debt of a TABLE some of whose rows no recorded answer reaches, or none when the table is not one this check judges.
export function unexercisedRows(table, keys, seen) {
  if (!(keys.every((k) => k.split(/\s+/).length < 3) && seen.length * 2 >= keys.length && seen.length < keys.length)) return null;
  const missing = keys.filter((k) => !seen.includes(k));
  return `TABLE ${table.split(/\s/)[0]}: ${missing.length} of its ${keys.length} row(s) appear in no recorded answer (${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ', …' : ''}). Every row of a table is verified by a vector: record inputs that reach them`;
}
