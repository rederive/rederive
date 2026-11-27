// What rdv config shows of an agent definition: the name, model and tools its front matter gives, each none when it gives none.
// none when the text has no front matter.
export function definitionFacts(text) {
  const lines = text.split('\n'); const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) return null;
  const field = (f) => { const l = lines.slice(1, end).find((x) => x.startsWith(`${f}:`)); return l === undefined ? null : l.slice(f.length + 1).replace(/^[ \t\r]+|[ \t\r]+$/g, ''); };
  return { name: field('name'), model: field('model'), tools: field('tools') };
}
