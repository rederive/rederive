// A name in snake case: the form unit names, Rust and Python identifiers start from.
export function snakeName(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').toLowerCase();
}
