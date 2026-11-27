// Whether rdv setup got the plugin in place, and the line it says about that.
export function pluginOutcome(installStatus, updateStatus) {
  const ok = installStatus === 0 || updateStatus === 0;
  return { ok, line: ok ? '  ✓ plugin installed for every project' : '  ! the plugin was not installed. Inside Claude Code run: /plugin install rederive@rederive' };
}
