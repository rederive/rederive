// rederive plugin — `rdv` for the session's shell (run by ./rdv). Claude Code puts a plugin's bin/ on the PATH of the commands
// an agent runs, AFTER the machine's own PATH. So on a machine with no `rdv` of its own, the skills' `rdv lock …` reaches this
// launcher, which hands over to the rdv that `rdv setup` recorded in ~/.rederive/config.json. (A machine whose own `rdv` is
// an older install still reaches that one first; the session-start brief names the command to use there.)
// No setup on record: fall through to the next `rdv` on PATH, so the plugin never makes rdv less available than it was.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, dirname, delimiter } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mine = (p) => { try { return dirname(realpathSync(p)) === realpathSync(here); } catch { return false; } };
let target = null;
try { const p = JSON.parse(readFileSync(join(process.env.REDERIVE_HOME || join(homedir(), '.rederive'), 'config.json'), 'utf8'))?.rdv?.path; if (p && existsSync(p) && !mine(p)) target = p; } catch {}
if (!target) for (const dir of (process.env.PATH || '').split(delimiter)) { const p = join(dir, 'rdv'); if (dir && existsSync(p) && !mine(p)) { target = p; break; } }
if (!target) { console.error('rdv is not installed. Run: npm i -g rederive && rdv setup'); process.exit(127); }
const [cmd, pre] = /\.[cm]?js$/.test(target) ? [process.execPath, [target]] : [target, []];
const r = spawnSync(cmd, [...pre, ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
