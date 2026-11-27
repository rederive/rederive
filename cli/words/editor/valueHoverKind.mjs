// Which value the cursor rests on, for the editor's hover: a documented value of its directive, a type in a contract's signature, a language, or nothing the editor explains.
export function valueHoverKind(holder, role, documented, typeName, language) {
  if (documented) return 'value';
  if (holder === 'SIG') return role === 'primary' && typeName ? 'type' : null;
  return holder === 'LANG' && language ? 'language' : null;
}
