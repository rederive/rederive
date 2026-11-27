// What rdv init does on disk for one file of the frame, once it is decided whether the file is to be written.
export function initWriteDo(stepWrite, rel, dryRun, exec) {
  const write = stepWrite && !dryRun;
  return { write, dir: rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '.', exec: write && exec };
}
