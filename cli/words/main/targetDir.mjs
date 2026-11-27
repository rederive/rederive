// The folder an rdv command works on: its second argument, unless that is missing or is a flag, in which case the folder rdv was run in.
export function targetDir(dirArg) {
  return dirArg && !dirArg.startsWith('-') ? dirArg : '.';
}
