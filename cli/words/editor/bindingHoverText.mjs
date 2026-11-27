// What the editor shows when the cursor rests on a language file's binding hash: what the hash is, and whether the contract still hashes to it.
export function bindingHoverText(status, unit, primarySha) {
  const now = status === 'ok' ? `✓ bound: \`${unit}.sir\` hashes to this today` : status === 'no-primary' ? `✗ \`${unit}.sir\` is not beside this file` : `✗ ${status}: \`${unit}.sir\` now hashes to \`${primarySha}\``;
  return `**PRIMARY-SHA256** — the canonical-text hash of the primary this file was written against (§23b)\n\n${now}`;
}
