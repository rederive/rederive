// The list of installed plugins as the claude command gave it: none when the command failed or wrote something that is not a list.
export function pluginListRead(status, stdout) {
  if (status !== 0 || !stdout) return null;
  let list; try { list = JSON.parse(stdout); } catch { return null; }
  return Array.isArray(list) ? list : null;
}
