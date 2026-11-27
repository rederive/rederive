// What kind of thing a declared definition is, as rdv defs lists it: a record of so many fields, a type by its text, a pinned value or a table.
export function defKindText(kind, fields, type) {
  if (kind === 'TYPE' && type !== null) return fields !== null ? `a record of ${fields} field(s)` : type;
  return kind === 'PINNED' ? 'a pinned value' : 'a table';
}
