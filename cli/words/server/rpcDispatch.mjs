// What the language server does with one message it was sent: run it, answer it, or say it cannot.
export function rpcDispatch(hasId, known, method) {
  if (!hasId) return known ? 'notify' : 'drop';
  if (known) return 'call';
  return method !== null && method.startsWith('$/') ? 'null' : 'unhandled';
}
