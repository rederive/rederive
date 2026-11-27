// The key a line of a pnpm lockfile opens at one depth of indentation, without its colon and quotes; none when the line opens no key there.
export function pnpmEntryKey(line, indent) {
  if (!line.startsWith(' '.repeat(indent)) || line[indent] === ' ' || !line.trimEnd().endsWith(':')) return null;
  return line.trim().replace(/:$/, '').replace(/^['"]|['"]$/g, '');
}
