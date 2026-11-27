// What rdv's status says once for a shared type whose definition changed: why, and which words are stopped until recorded again.
export function typeStopText(name, why, words) {
  return `TYPE ${name}: ${why.replace(/^the type \S+ /, '')}. ${words.length} word(s) use it and are stopped until each is recorded again under the new definition:\n  ${words.join(', ')}\n  For each: rdv lock <name> --rules <its contract>\n`;
}
