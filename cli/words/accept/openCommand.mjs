// The command that opens an address for the person on this kind of machine.
export function openCommand(platform, url) {
  if (platform === 'darwin') return { cmd: 'open', args: [url] };
  return platform === 'win32' ? { cmd: 'cmd', args: ['/c', 'start', '', url] } : { cmd: 'xdg-open', args: [url] };
}
