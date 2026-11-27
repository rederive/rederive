// What rdv setup does about --verifier: nothing when it was not given, else forget the verifier, remember it, or refuse the address.
export function setupVerifierStep(given, url, webAddress) {
  if (!given) return null;
  if (url === 'off') return 'forgetVerifier';
  return webAddress ? 'keepVerifier' : 'refuseVerifier';
}
