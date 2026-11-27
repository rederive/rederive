// The line rdv doctor prints about the commands a project can run: its tools folders and sir-factory.
export function doctorCommands(toolDirs, factoryLive) {
  const found = !!factoryLive && factoryLive !== 'unknown' && factoryLive !== 'unknown@unknown';
  return `  commands: tools/{${toolDirs.join(',') || 'none'}}  ·  sir-factory ${found ? 'found' : 'MISSING (npm i -D sir-factory@^0.4.0)'}`;
}
