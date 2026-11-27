// How a list of words is cut into requests to the held-out verifier, which takes only so many words in one request: the
// places in the list where each request starts and ends, in order. Every word is in exactly one request.
export function replayGroups(count, most) {
  const size = most < 1 ? 1 : most; const groups = [];
  for (let from = 0; from < count; from += size) groups.push({ from, to: Math.min(count, from + size) });
  return groups;
}
