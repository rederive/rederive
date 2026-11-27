// One row of rdv driver for a language a word can be ported to: the driver, where it came from, and whether its toolchain is ready.
export function driverRow(d) {
  return `  ${d.id.padEnd(8)} ${d.name} driver ${d.version}${d.sha256 === null ? '' : ` (installed, ${d.sha256.slice(0, 12)}…)`}   ${d.ok ? d.found ?? 'ready' : `NOT READY: ${d.hint}`}`;
}
