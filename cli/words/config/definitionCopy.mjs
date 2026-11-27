// A copy of an agent definition (a Markdown file that opens with a front matter between two lines of three hyphens) under another
// name and with a given model: the name line and the model line of the front matter are set, every other line is kept exactly.
// none when the text has no front matter.
export function definitionCopy(text, name, model) {
  const lines = text.split('\n'); const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) return null;
  const head = lines.slice(1, end).filter((l) => !/^(name|model):/.test(l));
  return ['---', `name: ${name}`, ...head, `model: ${model}`, ...lines.slice(end)].join('\n');
}
