// Whether the rdv first on PATH is some other file than the rdv now running, so that it is worth asking it what it can do.
export function olderRdvSuspect(first, firstReal, bin) {
  return !!first && firstReal !== bin;
}
