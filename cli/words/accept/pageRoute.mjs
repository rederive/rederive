// What a request to the served review page is for: the page itself, the rulings sent back, or nothing this serves.
export function pageRoute(method, url) {
  if (method === 'GET' && (url === '/' || url === '/accept.html')) return 'page';
  return method === 'POST' && url === '/rulings' ? 'rulings' : 'none';
}
