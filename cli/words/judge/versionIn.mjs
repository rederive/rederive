// The first version number (three numbers with full stops between them) in what a tool wrote about itself, or none.
export function versionIn(ok, stdout) {
  const m = ok ? stdout.match(/(\d+\.\d+\.\d+)/) : null;
  return m ? m[1] : null;
}
