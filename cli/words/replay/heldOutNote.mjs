// What an agent is told when the held-out check, run by itself, answered no.
export function heldOutNote(replayOut, words, limit) {
  return `${replayOut.trim()}\n\nThis check ran by itself because ${words === 1 ? 'a held word' : 'held words'} changed since the last commit while the recorded answers did not. If the person asked for a change in behaviour, record it (rdv relock) and tell them. Otherwise the edit broke something the recorded answers do not cover: fix it in general. Each word is checked at most ${limit} times between commits.`;
}
