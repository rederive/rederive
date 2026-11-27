// What rdv harden prints when it has staged agents: which to start, how the word was staffed, and what none of them may be shown.
// When a line names its own agent (typed: the project's definitions, or a composer), the first line says so; a step the project
// turned off staffs nobody.
export function hardenStartText(name, agents, staffed, staff, typed, attack, audit) {
  if (!agents.length) return [];
  const who = [`${staff.builders} builders`, ...(attack !== false ? [`${staff.adversaries} adversar${staff.adversaries === 1 ? 'y' : 'ies'}`] : []), ...(audit !== false ? [`${staff.readers} reader${staff.readers === 1 ? '' : 's'}`] : [])];
  return [`${name}: start these ${agents.length} agents now, all at once. Each reads only the file named for it and the files that file names (a role that can only read and write files, ${typed ? 'rederive:sir-reemitter-cr, or the agent named on its line' : 'rederive:sir-reemitter-cr'}):`, ...agents.map((a) => `  ${a}`),
    `${staffed ? `Staffed with ${who.length === 3 ? `${who[0]}, ${who[1]} and ${who[2]}` : who.join(' and ')} (.rederive/config.json, "effort"; or --effort small|full). ` : ''}Do not write their files yourself. A builder and an adversary are never shown the code; a reader is never shown the contract.\n\nWhen they have all finished: rdv harden ${name}`];
}
