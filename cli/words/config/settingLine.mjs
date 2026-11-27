// The line rdv config shows for one setting: its key, its value, where the value comes from, and what the setting does.
const FROM = { builtin: 'default', global: 'global file', project: 'project file', derived: 'from effort', definition: 'agent file' };
export function settingLine(row) {
  return `  ${row.key.padEnd(24)} ${row.value.padEnd(8)} ${FROM[row.from].padEnd(12)} ${row.about}${row.followed ? '' : ' NOT FOLLOWED YET: it is recorded, and no command acts on it.'}`;
}
