// Where the one real type stands in a union of the form "T | none", or -1 when the union is not of that form.
export function optionalAlt(kinds) {
  const rest = kinds.filter((k) => k !== 'none');
  if (rest.length !== 1 || rest.length === kinds.length) return -1;
  return kinds.indexOf(rest[0]);
}
