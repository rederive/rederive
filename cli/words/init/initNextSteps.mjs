// What rdv init tells the person to do next once the frame is installed.
export function initNextSteps(profile, installed, arg) {
  const rest = `
  2. Commit the scaffold. The CI seal arms itself on the first push.
  3. Build. The agent reads CLAUDE.md, the hooks enforce the contracts, and
     git refuses unverified units — argue with none of them.`;
  if (!profile) return `
next:
  1. In Claude Code, also install the paved road (skills + full roster):
       /plugin marketplace add rederive/rederive
       /plugin install rederive@rederive` + rest;
  if (installed) return `
next:
  1. The rederive plugin is installed and enabled (scope: project, marketplace ${arg}) —
     just open Claude Code here: rederive:sir-* agents and /rederive:* commands are ready.` + rest;
  return `
next:
  1. Plugin not installed — open Claude Code here and run:
       /plugin marketplace add ${arg}
       /plugin install rederive@rederive
     (or install the \`claude\` CLI so \`rdv init\` can do this for you next time).` + rest;
}
