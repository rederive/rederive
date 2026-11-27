// Which language drivers are installed on this machine, read from their folders without running any of them. Kept apart from
// the loader (drivers.mjs) so that the validator can ask "is this a language here?" without loading a driver.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { globalHome } from '../locks/config.mjs';

export const DRIVER_ID = /^[a-z][a-z0-9]{0,23}$/;
export const driversHome = (env = process.env) => join(globalHome(env), 'drivers');
export function installedDrivers(env = process.env) {
  const home = driversHome(env); if (!existsSync(home)) return [];
  return readdirSync(home).sort().filter((id) => DRIVER_ID.test(id) && existsSync(join(home, id, 'driver.mjs'))).map((id) => { let pkg = {}; try { pkg = JSON.parse(readFileSync(join(home, id, 'package.json'), 'utf8')); } catch { /* a bare folder */ } return { id, dir: join(home, id), version: String(pkg.version ?? '0.0.0'), package: pkg.name ?? null }; });
}
