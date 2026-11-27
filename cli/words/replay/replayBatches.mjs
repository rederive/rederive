// How the words to be sent to the held-out verifier are cut into requests, given the size of each word in order: a request
// takes words that follow one another, at most mostWords of them and at most mostUnits of size together; a word that is
// larger than that on its own still goes, alone.
export function replayBatches(sizes, mostWords, mostUnits) {
  const out = []; let from = 0, sum = 0;
  for (let i = 0; i < sizes.length; i++) {
    if (i > from && (i - from >= mostWords || sum + sizes[i] > mostUnits)) { out.push({ from, to: i }); from = i; sum = 0; }
    sum += sizes[i];
  }
  if (sizes.length > from) out.push({ from, to: sizes.length });
  return out;
}
