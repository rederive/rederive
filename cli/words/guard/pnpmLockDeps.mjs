// The packages a pnpm lockfile installs, read from its text.
import { pnpmSections } from './pnpmSections.mjs';
import { pnpmEntryKey } from './pnpmEntryKey.mjs';
import { pnpmDeps } from './pnpmDeps.mjs';
export function pnpmLockDeps(text, onlyBuilt) {
  const s = pnpmSections(text);
  const packageKeys = [], importerKeys = [];
  for (const l of s.packages) packageKeys.push(pnpmEntryKey(l, 2));
  for (const l of s.importers) importerKeys.push(pnpmEntryKey(l, 6));
  return pnpmDeps(packageKeys.filter((k) => k !== null), importerKeys.filter((k) => k !== null), onlyBuilt);
}
