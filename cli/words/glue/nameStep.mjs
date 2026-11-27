// What a node does to the name of the function being measured: it starts a named function, it adds a part to the path of names, or nothing.
export function nameStep(naming, label, isFunction) {
  if (!naming || !label) return { step: 'none', name: null };
  if (isFunction) return { step: 'named', name: label };
  return naming === 'assign' ? { step: 'none', name: null } : { step: 'inside', name: label };
}
