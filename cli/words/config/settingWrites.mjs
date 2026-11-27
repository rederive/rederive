// What is written to a settings file when a setting is given a value: the setting itself, or, for a shorthand, the settings it stands for.
export function settingWrites(key, said) {
  if (key !== 'harden.ask') return [{ key, value: said }];
  return [{ key: 'effort.small.askers', value: '0' }, { key: 'effort.full.askers', value: said === 'on' ? '1' : '0' }];
}
