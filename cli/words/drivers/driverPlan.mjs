// What rdv driver does with its arguments: add or remove a driver, show the usage of either when its argument is missing, list the drivers, or show the whole usage for anything else.
export function driverPlan(sub, what) {
  if (sub === 'add') return [what === null ? 'refuseAddUsage' : 'add'];
  if (sub === 'remove') return [what === null ? 'refuseRemoveUsage' : 'remove'];
  if (sub === null || sub === 'list') return ['list'];
  return ['refuseUsage'];
}
