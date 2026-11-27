// A contract with the address of its word's code changed: the two lines rdv stamps the address into, and nothing else.
export function readdressedContract(text, from, to) {
  const anchor = `ANCHOR ${from} export `, provenance = `PROVENANCE recorded by rdv from ${from}`;
  return text.split('\n').map((line) => {
    if (line.startsWith(anchor)) return `ANCHOR ${to} export ${line.slice(anchor.length)}`;
    return line === provenance ? `PROVENANCE recorded by rdv from ${to}` : line;
  }).join('\n');
}
