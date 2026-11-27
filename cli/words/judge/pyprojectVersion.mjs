// The version a Python project declares, read from the text of its pyproject.toml, or none.
export function pyprojectVersion(text) {
  const m = text.match(/^version\s*=\s*"([^"]+)"/m);
  return m ? m[1] : null;
}
