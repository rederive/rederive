// Whether a recorded text is wording to ask about: three or more pieces, and not written out whole anywhere in the contract.
export function phraseUnstated(v, stated) {
  return v.trim().split(/\s+/).length >= 3 && !stated.includes(v);
}
