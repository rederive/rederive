// The order of two words on the review page: by the file they are in, then by name.
export function pageWordOrder(aSource, aName, bSource, bName) {
  return aSource === bSource ? (aName < bName ? -1 : 1) : aSource < bSource ? -1 : 1;
}
