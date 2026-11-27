/**
 * `rdv doctor` — compares the live judge (cli/lib/judge.mts) against what `rdv init`
 * locked in rederive.lock, one row per component. This is the ONLY place that renders
 * that comparison; the SessionStart hook the plugin installs is expected to shell out to
 * `rdv doctor --brief`, so the one-liner format here is load-bearing, not cosmetic.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readLock, liveJudge, Lock } from './lock.mts';
import { defaultProfilesDir } from './lib/judge.mts';
import { doctorRow } from './words/doctor/doctorRow.mjs';
import { rdvRow as rdvRowOf } from './words/doctor/rdvRow.mjs';
import { doctorTail } from './words/doctor/doctorTail.mjs';
import { doctorRowLine } from './words/doctor/doctorRowLine.mjs';
import { doctorCommands } from './words/doctor/doctorCommands.mjs';
import { doctorPlan } from './words/doctor/doctorPlan.mjs';

export interface DoctorOptions { brief?: boolean; strict?: boolean; profilesDir?: string }

type Status = 'OK' | 'DRIFT' | 'MISSING' | 'STALE-LOCK' | 'LEGACY-LOCK';
interface Row { label: string; status: Status; lock: string; live: string }

// rdv.commit is `null` in the lock/live judge itself (a real npm install ships no .git — see
// rdvInfo) — never interpolate that raw into a display string ("rdv 0.5.0@null"); render it
// the same way sir-factory's own 'unknown' already reads.
// a lock written before the commit field existed has it `undefined` (the key is simply
// absent), a DIFFERENT case from `null` (recorded, deliberately, as "no commit to report") —
// rendered differently too, so "unrecorded" never gets confused with a real "unknown" result.
const dispLockCommit = (c: string | null | undefined): string => (c === undefined ? 'unrecorded' : c ?? 'unknown');

const row = (label: string, lockVal: string, liveVal: string): Row => doctorRow(label, lockVal, liveVal);

/** rdv gets its own row logic (not the generic `row()`): a lock from before the commit field
 * existed has `rdv.commit === undefined`. Printing that as DRIFT is a lie — the version
 * MATCHES, nothing moved, the lock is just missing information `rdv init` would happily add.
 * STALE-LOCK says that plainly; an actual version mismatch is still DRIFT either way. */
function rdvRow(lock: Lock, live: { version: string; commit: string | null }): Row {
  const lockCommit = lock.rdv?.commit;
  return rdvRowOf({ lockVersion: String(lock.rdv?.version), liveVersion: String(live.version), recorded: lockCommit !== undefined, lockCommit: lockCommit ?? null, liveCommit: live.commit ?? null });
}

/** The verifier row. A lock written before sir-factory replaced the lab records `lab` (@rederive/lab) and no `factory`:
 * that is not drift between two versions of one tool, it is a retired component — LEGACY-LOCK, shown with what the old
 * lock recorded and what is live now, so a re-run `rdv init` (which locks sir-factory) is the obvious fix. Never a crash. */
function factoryRow(lock: Lock, live: { version: string; commit: string }): Row {
  const liveStr = `${live.version}@${live.commit}`;
  if (!lock.factory && lock.lab) {
    return { label: 'sir-factory', status: 'LEGACY-LOCK', lock: `${lock.lab.package ?? '@rederive/lab'} ${lock.lab.version}@${lock.lab.commit}`, live: liveStr };
  }
  return row('sir-factory', `${lock.factory?.version}@${lock.factory?.commit}`, liveStr);
}

const lockedFactory = (lock: Lock): string =>
  lock.factory ? `${lock.factory.version}@${lock.factory.commit}` : lock.lab ? `(legacy lab ${lock.lab.version}@${lock.lab.commit})` : 'unrecorded';

function buildRows(lock: Lock, dir: string, profilesDir: string): Row[] {
  const live = liveJudge(dir, profilesDir);
  return [
    row('plugin', String(lock.plugin?.version), String(live.plugin.version)),
    factoryRow(lock, live.factory),
    rdvRow(lock, live.rdv),
    row('node', String(lock.toolchain?.node), String(live.toolchain.node)),
    row('cargo', String(lock.toolchain?.cargo), String(live.toolchain.cargo)),
  ];
}

function briefLine(lock: Lock, rows: Row[]): string {
  const tail = doctorTail(rows.map((r) => ({ label: r.label, status: r.status })));
  return `rederive: plugin ${lock.plugin?.version} · sir-factory ${lockedFactory(lock)} · ` +
    `rdv ${lock.rdv?.version}@${dispLockCommit(lock.rdv?.commit)} — ${tail}`;
}

export function cmdDoctor(dir: string, opts: DoctorOptions = {}): number {
  // gather, then ask the plan (doctorPlan, a held word) for the steps to run and the exit code
  const lock = readLock(dir) as Lock;
  const rows = lock ? buildRows(lock, dir, opts.profilesDir ? opts.profilesDir : defaultProfilesDir()) : [];
  const plan = doctorPlan({ hasLock: !!lock, brief: !!opts.brief, strict: !!opts.strict, statuses: rows.map((r) => r.status), portable: lock?.plugin?.portable ?? null });
  const STEPS: Record<string, () => void> = {
    // rederive.lock is written only for a project set up from a profile (rdv init --lang … --type …). Without one there is no
    // recorded toolchain to compare, and nothing is wrong: say so, and say where the project's standing is shown.
    noLock: () => console.log('Nothing to check: this project has no rederive.lock, which only a project set up from a profile has. Nothing is wrong. For where the project stands, run: rdv'),
    brief: () => console.log(briefLine(lock, rows)),
    header: () => console.log(`rdv doctor  ${lock.profile?.lang}-${lock.profile?.type}  (locked ${lock.lockedAt})`),
    rows: () => { for (const r of rows) console.log(doctorRowLine(r)); },
    commands: () => {
      const toolDirs = ['lab', 'install', 'emit'].filter((t) => existsSync(join(dir, 'tools', t)));
      console.log(doctorCommands(toolDirs, rows.find((r) => r.label === 'sir-factory')?.live ?? null));
    },
    note: () => console.log('  note: plugin marketplace is machine-local (a "directory" source, an absolute path) — not portable to another machine (release blocker, not fixed here)'),
  };
  for (const step of plan.steps) STEPS[step]();
  return plan.code;
}
