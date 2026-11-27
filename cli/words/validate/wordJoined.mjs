// Whether a word in a recorded answer is two pieces side by side: one the contract states, and one (three letters or more) that came in.
export function wordJoined(w, stated, given) {
  for (let k = 1; k < w.length; k++) {
    const a = w.slice(0, k), b = w.slice(k);
    if ((b.length >= 3 && stated.includes(a) && given.includes(b)) || (a.length >= 3 && given.includes(a) && stated.includes(b))) return true;
  }
  return false;
}
