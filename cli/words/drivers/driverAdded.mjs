// What rdv driver add says once a driver is in place: installed or replaced, its fingerprint, and whether the language itself is usable here.
export function driverAdded(d) {
  return [`${d.replaced ? 'Replaced' : 'Installed'} the ${d.name} driver ${d.version} (--lang ${d.id}) in ${d.dir}\n  fingerprint ${d.sha256.slice(0, 16)}…`,
    d.ok ? `  ${d.name} itself is here: ${d.found ?? 'found'}` : `  ${d.name} itself is not usable here yet: ${d.hint}`];
}
