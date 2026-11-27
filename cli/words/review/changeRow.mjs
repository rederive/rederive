// One changed part of a contract as the review comment shows it: its heading, what changed, and why when the reason changed.
export function changeRow(c) {
  const body = c.isDiff ? c.shown : c.kind === 'removed' ? `<del>${c.shown}</del>` : `<ins><b>${c.shown}</b></ins>`;
  return `#### ${c.label} · ${c.kind} · ${c.chip}\n${body}${c.why === null ? '' : `\n\n<sub>Why: ${c.why}</sub>`}`;
}
