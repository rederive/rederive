// What rdv setup says once it has remembered a held-out verifier: its address, where its token is read from, and what changes from now on.
export function verifierSaved(url, tokenFile, tokenThere) {
  return `Held-out verifier: ${url}\n  token read from ${tokenFile}${tokenThere ? '' : '   (that file does not exist yet)'}\n  From now on \`rdv replay\` asks it, and sessions are told to run the held-out check before reporting a change that was meant to keep behaviour.`;
}
