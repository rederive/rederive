// What a named preset sets, in the order it is written. none for a name that is no preset. No preset sets who may declare a word:
// only a person's own choice of declare.by does that.
const set = (...pairs) => pairs.map(([key, value]) => ({ key, value }));
const PRESETS = {
  fast: () => set(['harden.ask', 'off'], ['harden.attack', 'off'], ['harden.audit', 'off'], ['harden.settle', 'on'], ['harden.strength', 'off'], ['effort.smallUpTo', '1000000']),
  balanced: () => set(['harden.ask', 'off'], ['harden.attack', 'on'], ['harden.audit', 'on'], ['harden.settle', 'on'], ['harden.strength', 'on'], ['effort.smallUpTo', '6']),
  full: () => set(['harden.ask', 'on'], ['harden.attack', 'on'], ['harden.audit', 'on'], ['harden.settle', 'on'], ['harden.strength', 'on'], ['effort.smallUpTo', '2']),
};
export function presetSets(name) {
  return Object.hasOwn(PRESETS, name) ? PRESETS[name]() : null;
}
