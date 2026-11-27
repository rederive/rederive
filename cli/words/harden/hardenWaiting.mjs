// What rdv harden says when the agents it named have not all finished: who has written their file and who has not.
export function hardenWaiting(name, f) {
  const who = f.stage === 'wave' ? `Builders ${f.buildersIn} of ${f.buildersOut}, adversaries ${f.adversariesIn} of ${f.adversariesOut}, readers ${f.readersIn} of ${f.readersOut} have written their file.`
    : `The differ has${f.differIn ? '' : ' not'} written its file${f.settling ? `, and the settler has${f.answersIn ? '' : ' not'}` : ''}.`;
  return `${name}: still waiting for agents. ${who}\nWhen they have finished: rdv harden ${name}`;
}
