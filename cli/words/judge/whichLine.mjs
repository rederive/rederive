// Where a command is, read from what `which` wrote: its first line, or none when it found nothing.
export function whichLine(ok, stdout) {
  if (!ok || !stdout) return null;
  return stdout.split('\n')[0].trim() || null;
}
