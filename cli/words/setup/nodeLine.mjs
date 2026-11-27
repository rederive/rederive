// The line rdv setup prints about this machine's Node: locking needs 22.15 or later.
export function nodeLine(version) {
  const [maj, min] = version.split('.').map(Number);
  return maj > 22 || (maj === 22 && min >= 15) ? `  ✓ Node ${version}` : `  ! Node ${version}: locking needs 22.15 or later`;
}
