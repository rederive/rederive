// Which agent definitions a model setting writes, as the role and the model of each: agents.<role>.model writes that role's,
// agents.all.model every role's, in the order of the roles. Nothing for any other key.
const ROLES = ['builder', 'composer', 'adversary', 'reader', 'asker', 'differ', 'settler', 'porter'];
export function agentWrites(key, said) {
  const m = /^agents\.([a-z]+)\.model$/.exec(key);
  if (m === null) return [];
  return m[1] === 'all' ? ROLES.map((role) => ({ role, model: said })) : ROLES.includes(m[1]) ? [{ role: m[1], model: said }] : [];
}
