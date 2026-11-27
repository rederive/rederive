// Why a function cannot be locked from the calls a locked function makes: the parent is not locked, could not be traced, or never called it. None when it can.
export function fromRefusal(f) {
  if (!f.found) return `--from ${f.from}: nothing by that name is locked. locked: ${f.locked}`;
  if (f.traceError !== null) return `Cannot lock ${f.exp} from ${f.from}: ${f.traceError}`;
  if (f.calls <= 0) return `Cannot lock ${f.exp} from ${f.from}: ${f.parentExport} never called it while running over its recorded inputs.`;
  return null;
}
