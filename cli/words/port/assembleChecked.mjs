// What rdv assemble --check says once it has compared the package with its manifest: nothing changed, or the changed files and failure.
export function assembleChecked(changed) {
  return changed === 0 ? ['sayUnchanged'] : ['sayChanged', 'exitFailed'];
}
