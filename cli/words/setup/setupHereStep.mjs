// What rdv setup does about --here: nothing when it was not given, else write this project's mode or refuse the word given.
export function setupHereStep(given, here, modes) {
  if (!given) return null;
  return !here || !modes.includes(here) ? 'refuseHere' : 'writeHere';
}
