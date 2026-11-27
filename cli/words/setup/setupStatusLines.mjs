// What rdv setup --status says about this machine and this project: when it was set up, what the project says, and the held-out verifier.
export function setupStatusLines(s) {
  const lines = [s.setup ? `Set up on ${s.setup.setupAt}: mode ${s.setup.mode}, rdv at ${s.setup.rdvPath}${s.setup.rdvMissing ? '  (MISSING: run rdv setup again)' : ''}` : 'Not set up yet. Run: rdv setup'];
  if (s.here) lines.push(`This project says: ${s.here}`);
  if (s.verifier) lines.push(`Held-out verifier: ${s.verifier.url}${s.verifier.hasToken ? '' : `   (NO TOKEN: ${s.verifier.tokenFile ?? 'set RDV_VERIFIER_TOKEN'} is missing or empty)`}`);
  return lines;
}
