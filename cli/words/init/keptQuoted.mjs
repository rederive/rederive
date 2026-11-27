// The project's own lines that rdv init --adopt keeps or drops, as one quoted list for a report line, each cut to 60 characters.
export function keptQuoted(lines) {
  return lines.map((k) => `"${k.length > 60 ? k.slice(0, 60) + '…' : k}"`).join(', ');
}
