// What a batch of recorded answers cites after its word's code has moved: a cite of the code "as it stood" names the new address.
export function movedCite(cite, from, to) {
  return cite === `${from} as it stood` ? `${to} as it stood` : cite;
}
