// What is wrong with a language driver, in words, or none when rdv can use it.
const SHAPE = [['id', 'string'], ['name', 'string'], ['version', 'string'], ['toolchain', 'function'], ['native', 'function'], ['room', 'function'], ['artifact', 'function'], ['prepare', 'function'], ['defines', 'function'], ['use', 'function']];
export function driverFault(where, d) {
  if (!d.isObject) return `${where}: a driver's default export is a function that returns the driver`;
  if (!d.apiOk) return `${where}: it is written for driver api ${d.api}, and this rdv speaks api ${d.speaks}`;
  const missing = SHAPE.find(([k, t]) => d.kinds[k] !== t);
  if (missing) return `${where}: it has no ${missing[0]} (${missing[1] === 'function' ? 'a function' : 'text'})`;
  if (!d.idOk) return `${where}: its id ${d.id} is not a language id (lower-case letters and digits)`;
  return d.badLists.length ? `${where}: ${d.badLists[0]} is a list of text` : null;
}
