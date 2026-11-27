// What is wrong with one entry of a list of moves handed to rdv move, or none: an entry is a record that names a word and where
// its code goes, and may name where its rules file and its inputs file go.
const KEYS = ['name', 'to', 'rules', 'inputs'];
export function moveLineFault(entry, n) {
  const say = (what) => `move ${n}: ${what}. A move is written { "name": "<word>", "to": "<new path of its code>" }, and may add "rules" and "inputs", the new paths of those files.`;
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return say('it is not a record');
  const odd = Object.keys(entry).find((k) => !KEYS.includes(k));
  if (odd !== undefined) return say(`${JSON.stringify(odd)} is not something a move has`);
  const bad = KEYS.find((k, i) => (i < 2 || Object.hasOwn(entry, k)) && (typeof entry[k] !== 'string' || entry[k] === ''));
  return bad === undefined ? null : say(`"${bad}" must be a text that is not empty`);
}
