// One line of a builder's questions file as a question: the line without the white space around it and without the list
// marker or number it begins with. none for a line that is empty or only white space.
export function builderQuestion(line) {
  const t = line.trim();
  return t ? t.replace(/^[-*\d.)\s]+/, '') : null;
}
