// Is what was sent back to the served review page a rulings text from the page itself? It carries the token only the page was given.
export function rulingsPostOk(msg, token) {
  return typeof msg?.token === 'string' && msg.token === token && typeof msg.text === 'string';
}
