// What rdv's hook does, in order, about one use of a tool: a tool that can change source without passing the edit check
// is looked at for a hand-made port first, and a shell command ends there; a tool that names a file has that file checked
// against what is held and against the dictionary.
export function hookEditSteps(off, tool, file) {
  return [...(off ? ['handPortEdit'] : []), ...((off && tool === 'Bash') || file === null ? [] : ['heldFile', 'dupes'])];
}
