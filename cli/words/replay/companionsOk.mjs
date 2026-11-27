// Are the path and companion files sent with one word of a request something the remote verifier will write out and run?
// A word sent on its own has neither (none and none). Otherwise the word's own path and every companion's path must be a
// plain relative path that stays inside the folder the runner works in.
const PATH = /^(?!\.{1,2}(\/|$))(?!.*\/\.{1,2}(\/|$))[^\\:\/\u0000-\u001f]+(\/[^\\:\/\u0000-\u001f]+)*$/;
const pathOk = (p) => typeof p === 'string' && p.length <= 300 && PATH.test(p);
export function companionsOk(path, files) {
  if (path === null && files === null) return true;
  return pathOk(path) && Array.isArray(files) && files.length <= 300 && files.every((f) => Boolean(f) && pathOk(f.path) && typeof f.text === 'string');
}
