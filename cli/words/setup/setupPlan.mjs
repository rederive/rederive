// The plan rdv setup shows before it does anything: the three things it will do on this machine.
export function setupPlan(p) {
  return [
    'rdv setup: once for this machine.\n',
    `  1. Write ${p.configPath}`,
    `       mode: ${p.mode}    rdv: ${p.rdvPath} (${p.version})`,
    p.claude
      ? `  2. Install the plugin for every project:\n       claude plugin marketplace add ${p.marketplace}\n       claude plugin install rederive@rederive --scope user   (or update it if it is already installed)`
      : '  2. Claude Code (`claude`) is not on PATH, so the plugin cannot be installed from here.\n       Inside Claude Code run: /plugin marketplace add rederive/rederive  then  /plugin install rederive@rederive',
    '  3. Nothing is written into any project. A project gets a .rederive/ folder the first time something is locked.\n',
  ];
}
