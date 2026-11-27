// How rdv setup ends: its closing lines, and an exit code that says whether the plugin it tried to install is in place.
export function setupDone(mode, claude, pluginOk) {
  return {
    lines: [
      `\nDone. Open Claude Code in any project and build as usual${mode === 'off' ? ' (rederive is installed but silent: mode off)' : ''}.`,
      'See what a session will be told: rdv setup --status     Turn it off in one project: rdv setup --here off',
    ],
    code: claude && !pluginOk ? 1 : 0,
  };
}
