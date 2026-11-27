// What one setting of rederive may be: its kind, what it may hold, what it is when no file says, one line saying what it does, whether it
// is shorthand for other settings, and whether any command acts on it yet. none for a key that is no setting.
const choice = (key, choices, fallback, about, followed) => ({ key, holds: 'choice', choices, min: 0, max: 0, may: `one of: ${choices.join(', ')}`, fallback, about, shorthand: false, followed });
const whole = (key, min, max, fallback, about) => ({ key, holds: 'whole', choices: [], min, max, may: `a whole number from ${min} to ${max}`, fallback, about, shorthand: false, followed: true });
const MODELS = ['sonnet', 'opus', 'haiku', 'fable', 'inherit'];
const agentType = (role, plugin, who) => choice(`agents.${role}.type`, [plugin, `rdv-${role}`], plugin, `Which agent definition ${who} is started as: the plugin's ${plugin}, or this project's own rdv-${role} (.claude/agents/rdv-${role}.md). rdv names it where it says which agents to start.`, true);
const agentModel = (role, who) => ({ key: `agents.${role}.model`, holds: 'choice', choices: MODELS, min: 0, max: 0, may: `one of: ${MODELS.join(', ')}`, fallback: 'sonnet', about: `The model in the definition ${who} is started as, read from that file. Setting it writes .claude/agents/rdv-${role}.md (a copy of the plugin's definition, same tools and text, with this model) and points agents.${role}.type at it.`, shorthand: true, followed: true });
const ROLES = [['builder', 'rederive:sir-reemitter-cr', 'a builder'], ['composer', 'rederive:sir-composer', 'a builder of a word made of other words'], ['adversary', 'rederive:sir-reemitter-cr', 'an adversary'], ['reader', 'rederive:sir-reemitter-cr', 'a reader of the code'],
  ['asker', 'rederive:sir-reemitter-cr', 'an asker'], ['differ', 'rederive:sir-reemitter-cr', 'a differ'], ['settler', 'rederive:sir-reemitter-cr', 'a settler'], ['porter', 'rederive:sir-reemitter-cr', 'a builder for rdv port']];
const onOff = (key, about, shorthand, followed) => ({ key, holds: 'onoff', choices: [], min: 0, max: 0, may: 'on or off', fallback: 'on', about, shorthand, followed });
const KINDS = () => [
  choice('mode', ['full', 'vibe', 'locks', 'off'], 'off', 'How rederive works in this project: full (verify what decides something), vibe (drafts now, harden when asked), locks (only hold what works), off.', true),
  whole('composition.decisions', 0, 1000000, '1', 'How many things a function that composes other words may decide itself.'),
  whole('effort.smallUpTo', -1, 1000000, '2', 'A word whose code decides this many things or fewer is hardened with the small staffing; -1 means no word is small.'),
  whole('effort.small.builders', 2, 9, '2', 'Independent builders for a small word.'),
  whole('effort.small.adversaries', 1, 9, '1', 'Adversaries for a small word.'),
  whole('effort.small.readers', 1, 9, '1', 'Readers of the code for a small word.'),
  whole('effort.small.askers', 0, 9, '0', 'Askers who read a small word\'s contract for gaps before anything is built; 0 is nobody.'),
  whole('effort.full.builders', 2, 9, '3', 'Independent builders for any other word.'),
  whole('effort.full.adversaries', 1, 9, '2', 'Adversaries for any other word.'),
  whole('effort.full.readers', 1, 9, '2', 'Readers of the code for any other word.'),
  whole('effort.full.askers', 0, 9, '1', 'Askers who read any other word\'s contract for gaps before anything is built; 0 is nobody.'),
  onOff('harden.ask', 'Askers read a contract for gaps before anything is built. Shorthand for effort.small.askers and effort.full.askers: off writes 0 to both, on writes 0 and 1.', true, true),
  onOff('harden.attack', 'The adversarial pass: adversaries who see the rules and never the code attack every build.', false, true),
  onOff('harden.audit', 'The audit: readers who see only the code write down what it does, and a differ compares that with the contract.', false, true),
  onOff('harden.settle', 'A settler answers the points that were raised; off leaves them for the coding agent.', false, true),
  onOff('harden.strength', 'Measure how well a word\'s recorded answers would catch a wrong edit, each time it is recorded.', false, true),
  choice('declare.by', ['person', 'agent'], 'person', 'Who may declare a word working as expected: person, or agent (the coding agent may attest; that is recorded as ATTESTED, never as accepted).', true),
  ...ROLES.flatMap(([role, plugin, who]) => [agentType(role, plugin, who), agentModel(role, who)]),
  { ...agentModel('all', 'every role'), about: 'Shorthand: sets agents.<role>.model for every role at once, each in its own file .claude/agents/rdv-<role>.md. Shown as the model they share, or mixed.' },
];
export function settingKind(key) {
  return KINDS().find((k) => k.key === key) ?? null;
}
