// Which unit and which language a contract's language file belongs to, from its file name alone (strip.js.sir is the js file of strip).
export function familyFile(name) {
  const m = name.match(/^(.+?)\.([^.]+)\.sir$/);
  return m ? { unit: m[1], lang: m[2] } : null;
}
