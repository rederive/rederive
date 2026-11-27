// Whether asking first is on for a project, from how many askers its two staffings have: on when either has one or more.
export function askSwitch(smallAskers, fullAskers) {
  return smallAskers > 0 || fullAskers > 0 ? 'on' : 'off';
}
