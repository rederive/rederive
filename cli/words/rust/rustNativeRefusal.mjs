// Why a word has no generated Rust signature: it changes an argument, takes the rest of its arguments, or carries an unnamed shape too wide for a Rust tuple. None when it has one.
export function rustNativeRefusal(state, rest, wide, widest) {
  if (state) return 'a word that changes one of its arguments has no generated Rust signature yet';
  if (rest) return 'a word that takes "...rest" arguments has no Rust signature yet';
  if (wide > widest) return `its signature has an unnamed record or tuple of ${wide} values, and in Rust an unnamed record is a tuple, which is carried up to ${widest} wide. Give the shape a name: declare it once under defs/ (TYPE Name = record[…], with a CITED line saying where the shape comes from) and use the name in the SIG. A named record is a Rust struct and may have any number of fields`;
  return null;
}
