// The version of cargo, read from what `cargo --version` wrote.
export function cargoVersion(ok, stdout) {
  if (!ok) return 'unknown';
  const said = stdout.trim();
  return said.split(/\s+/)[1] || said;
}
