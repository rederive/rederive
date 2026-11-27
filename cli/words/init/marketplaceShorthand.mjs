// What kind of place a --marketplace value names when it is not written as JSON: a file URL, a local path, a GitHub repository, or something else.
export function marketplaceShorthand(v) {
  if (v.startsWith('file://')) return { kind: 'file', value: v.slice(7) };
  if (v.startsWith('.') || v.startsWith('/') || v.startsWith('~')) return { kind: 'local', value: v };
  if (/^[\w.-]+\/[\w.-]+$/.test(v)) return { kind: 'github', value: v };
  return { kind: 'other', value: v };
}
