// Whether a file read earlier in this run, and kept in memory, is still the file on disk. The one decision in rdv's cache of
// reads: a kept copy is used only while the file system says the file has the same size and was last written at the same
// moment. Nothing kept means it is read. (A file rdv itself writes is forgotten when it is written, by the writer.)
export function keptIsCurrent(kept, seen) {
  if (kept === null) return false;
  return kept.size === seen.size && kept.modified === seen.modified;
}
