// What rdv audit counts in a project's installed packages: how many, how many dev-only, and which can run code at install.
export function auditTally(entries) {
  const hookPackages = entries.filter((e) => e.hook).map((e) => e.name).sort();
  const devOnly = entries.filter((e) => e.dev).length;
  const hooks = hookPackages.length;
  return { delivered: entries.length, devOnly, runtime: entries.length - devOnly, hooks, hookPackages, shown: hookPackages.slice(0, 8).join(', ') + (hooks > 8 ? `, +${hooks - 8} more` : '') };
}
