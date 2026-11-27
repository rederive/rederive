// The length of a message's body, read from the header the language server protocol puts before it.
export function frameLength(header) {
  const m = header.match(/Content-Length:\s*(\d+)/i);
  const n = m ? +m[1] : NaN;
  return Number.isFinite(n) ? n : null;
}
