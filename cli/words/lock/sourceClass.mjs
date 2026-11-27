// What kind of evidence a recorded answer is, by the class of where it came from: its rank, whether it counts as evidence
// from outside the model, and the words a receipt uses for it. none for a class that does not exist.
const CLASSES = {
  anchor: { rank: 5, outside: true, words: 'real answers from outside' },
  reference: { rank: 4, outside: true, words: 'an existing implementation that was run' },
  construction: { rank: 3, outside: true, words: 'worked out from the definition itself' },
  ruling: { rank: 2, outside: false, words: 'a person\'s decision' },
  derived: { rank: 1, outside: false, words: 'a generator written for this from the documents (no outside witness)' },
  self: { rank: 0, outside: false, words: 'this code\'s own behavior (holds it steady; not evidence it is right)' },
};
export function sourceClass(name) {
  return Object.hasOwn(CLASSES, name) ? { ...CLASSES[name] } : null;
}
