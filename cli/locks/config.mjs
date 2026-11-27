// The two small settings files behind "set it up once, then just build":
//   ~/.rederive/config.json           written by `rdv setup`: the mode for every project, and where this rdv lives
//   <project>/.rederive/config.json   written by `rdv setup --here <mode>`: this project's own answer, which wins
// REDERIVE_HOME moves the first one (tests, and anyone who keeps dotfiles elsewhere).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

export const MODES = ['full', 'vibe', 'locks', 'off'];
export const globalHome = (env = process.env) => env.REDERIVE_HOME || join(homedir(), '.rederive');
export const globalConfigPath = (env = process.env) => join(globalHome(env), 'config.json');
export const projectConfigPath = (root) => join(root, '.rederive', 'config.json');
const read = (p) => { try { const j = JSON.parse(readFileSync(p, 'utf8')); return j && typeof j === 'object' ? j : null; } catch { return null; } };
export const readGlobalConfig = (env = process.env) => read(globalConfigPath(env));
export const readProjectConfig = (root) => read(projectConfigPath(root));
export function writeConfig(path, config) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(config, null, 2) + '\n'); }
/** The mode in force for a project: its own setting, else the global one, else null (rederive was never set up: say nothing). */
export function modeFor(root, env = process.env) {
  const here = readProjectConfig(root)?.mode, all = readGlobalConfig(env)?.mode;
  return MODES.includes(here) ? here : MODES.includes(all) ? all : null;
}

/** The held-out verifier in force here, if one was set up (rdv setup --verifier <url>): its address and the caller's token.
 *  The token is read from its file each time and never stored in a config file. */
export function verifierFor(root, env = process.env) {
  const v = readProjectConfig(root)?.verifier ?? readGlobalConfig(env)?.verifier; if (!v || typeof v.url !== 'string' || !v.url) return null;
  let token = env.RDV_VERIFIER_TOKEN || null; if (!token && v.tokenFile) { try { token = readFileSync(v.tokenFile, 'utf8').trim() || null; } catch { /* no token: the caller is told */ } }
  return { url: v.url, token, tokenFile: v.tokenFile ?? null };
}
const HELD_OUT = 'A held-out verifier is set up for this machine. Before you report a change that was meant to keep what a word does (a refactor, a tidy-up, a speed-up, a move), run: rdv replay. It compares each held word with its last committed version on cases that are held where you cannot see them, and answers yes or no for each. NO means the word behaves differently on a case you were not shown. Do not look for the cases and do not try variations until it says yes: find what the change broke in general, or tell the person the behaviour changed. Report its answers as given.';

// What the agent is told at the start of every session when rederive is on. This IS the methodology, at the size of a
// standing instruction: route by what a wrong answer would cost, lock before changing, reuse before writing, verify what
// decides something, leave the rest alone and say so. The person is never asked to learn any of it.
const SHAPE_RULE = 'Keep every function to one of three shapes. It decides: a few decisions (six at most), calling nothing else of this project; a function that decides a rule of the product (a price, a rate, a limit, a formula, the condition for something to happen) is a word, however short, with a contract and recorded answers. Or it composes: it calls words in order and decides at most once itself. Or it touches the outside (keys, the screen, the clock, randomness) and decides at most once. Work top down: write the composing function first as a short list of named steps, then build each step. Give every piece a name someone using the product would recognise. If you are told SHAPE at the end of a turn, split what it names or say in your report why it stays. rdv glue --shape shows where things stand.';
const PORT_RULE = 'To make this project\'s words in another language, do not translate them by hand. For each word: rdv port <name> --lang <language>, start the independent builders it names (they are given the contract and never the existing code), then rdv port <name> --lang <language> --grade. rdv driver lists the languages this machine can port to; if the one you need is not there, stop and tell the person, and do not translate by hand instead. A word needs a typed SIG to be ported; if rdv port refuses one, do what it says (give the word real types; a record that several words share, or a wide one, is declared once under types/ and named in the SIG, and is not split into loose arguments) and port it then. Use what was graded as it is in the new project; do not rewrite it. What is not a word (the loop, drawing, input) you write in the new language yourself, calling the ported words. In your report say which words were ported and verified, and which were not and why.';
const TYPES_RULE = 'A shape, a pinned value or a table that several words share (a player, an order, a list of codes) is declared once, in defs/<name>.def.sir, with a line under it saying where it comes from: TYPE Fighter = record[hp: i64, queued: text | none] and, indented below, CITED document docs/DESIGN.md, section "A fighter". The source is one of spec, package, document, decision, assumption; a definition with no CITED line is refused. If nothing says what the shape should be, write CITED assumption <who> <when>: <what you assumed>, never an invented source: assumptions are listed (rdv defs) so they can be found and confirmed. A contract\'s SIG names the type (f: Fighter). A record is exact: every field is always there, and "no value" is written none, never left out, so whatever makes one must set every field. Changing a definition stops every word that uses it until each is recorded again.';
const COMMON = [
  'Before you change a function that works, lock it first (skill rederive:lock), then make the change. Lock ALL of what it does now, including the cases you are about to change: the point is to see exactly which answers the change moved. Leaving those cases out to avoid a STOP hides the change.',
  'A STOP means recorded answers changed. If every changed answer is one the person\'s request calls for, record it with their own words as the reason (rdv relock <name> --accept --reason "<their words>") and tell them which answers changed. Do not ask permission for what they already asked for. If any changed answer is not explained by their request, record nothing: fix the edit, or show them that answer and ask.',
  'After a change the person asked for, record the new behavior too: add inputs that exercise it (rdv lock <name> --inputs <file>), so the next edit cannot undo it unnoticed. Say plainly if you did not.',
  'Before you write a function, look in the project dictionary below. If a word there does the job, use it.',
  'When a function has grown to do several jobs and you are about to add to it, split it into named parts first (skill rederive:split).',
];
const FULL_ONLY = [
  'New logic that decides something a wrong answer would cost (money, dates, permissions, parsing, limits) and has a name worth saying: build it as a verified part (skill rederive:greenfield-quorum). Ask the person only about real disagreements between existing libraries, in terms of what each choice means for them. When no existing implementation can be run, the most useful thing to ask the person for is real answers: twenty actual results from the world (a table, last year\'s records).',
  'Replacing a dependency: skill rederive:sir-verify. Code with no tests gets rederive:preflight first.',
  PORT_RULE,
  TYPES_RULE,
];
const TAIL = [
  'Screens, wiring, configuration and one-off scripts: just build them. Do not lock or verify them.',
  SHAPE_RULE,
  'End your report with three short lists: what is locked, what is verified, and what is unchecked. Never claim more than a receipt says.',
  'Questions raised by builders and adversaries are yours to answer, not the person\'s. rdv questions <name> lists them; answer each by naming the line of the contract that settles it, or add a rule that does (marked EARNED), and record your answers with rdv settle <name> --answers <file>. Put to the person only a real choice about what the product should do that nothing written decides, as one plain question. Never hand them the list.',
  'Use the receipt\'s own word for a built function. PENDING and CANDIDATE are not verified: say so. Only the person declares something working as expected. When words have earned it, put them to the person on a page: run rdv accept --page --wait in the background. It opens the page for them, waits, and records what they press back itself, then ends and tells you what they ruled. (Where no browser can reach this machine: rdv accept --page writes the page as a file, and what they paste back from it is saved exactly as pasted and recorded with rdv accept --rulings <file>.) Never write, change or send a rulings text yourself, never declare a word for them any other way, and never before they say so. What they wrote under a word they did not accept is your brief for it, in their words.',
];
// Vibe mode: build fast, but leave a trail that can be hardened later. Every new piece of logic gets a name, a few written
// rules and one builder, and is held as a DRAFT. Nothing is verified along the way and nothing claims to be.
const VIBE = [
  'For a feature, decide what it needs and split it quickly into named words plus glue. A word is one small job with a name worth saying: it takes plain values and returns an answer, with no network, files, database or randomness. Look in the project dictionary below first and reuse any word that does the job.',
  'For each new word, write its contract before any code, in a file of its own (for example rules/<name>.sir). It is a SIR primary file with as few lines as you need: if the word follows a spec or a package, say so first (FIDELITY spec, then ANCHOR <the document and section>) and mark what comes from it with CITED; give a SIG line with real types (SIG name(amount: i64, country: text) -> i64 | none). A shape several words share is declared once, in defs/<name>.def.sir (TYPE Fighter = record[hp: i64, queued: text | none], with an indented line under it saying where it comes from: CITED document <where>, or CITED assumption <who> <when>: <what you assumed> when nothing says), and named in the SIG (f: Fighter); a record is exact, so every field is always there and "no value" is written none, never left out. Then an ENVELOPE line saying which inputs the rules cover, then one rule per line (R1, R2, …). Each rule says one thing: what the word does, never how. A table of values goes in a TABLE (its rows indented under it) or a PINNED line, never inside a sentence, and any exact text the word returns is stated. Name no language feature. Whatever a contract still lacks is listed as contract debt by rdv show <name>; a draft may carry debt, and it has to be cleared before the word is hardened.',
  'Have a subagent write each word from its rules alone: one word per file, exported under its name, with no imports. Give the subagent the rules, the export name and the file path, and nothing else (rederive:sir-reemitter does exactly this). Start the words of one feature together. If you cannot start subagents, write the word yourself from the rules and nothing else.',
  'Then write a file of inputs for the word (a JSON list of argument lists; never the answers), eight or more, covering each rule and its edges, and record it: rdv lock <file> <function> --rules <rules.txt> --inputs <inputs.json>. It is now a DRAFT. If the answers the receipt shows are not what the rules say, fix the word or the rule and record it again.',
  'Screens, wiring and configuration: just write them, calling the words, in functions that compose or touch the outside and decide nothing more.',
  'Do not stop to harden anything unless the person asks. When they do ("harden this", "get it ready for production"), run rdv harden <name> for each draft, start every agent it names at once, and run it again each time they have finished, until it names no more; rdv status --require accepted shows what is left.',
  'To change what a word does, change its rules file first, then have a subagent rewrite the word from the new rules, add inputs for the new behaviour, and record all of it together in the person\'s words: rdv relock <name> --accept --reason "<their words>" --rules <rules.txt>. The command refuses without rules that actually changed. A STOP the person did not ask for is a mistake: fix the edit.',
  SHAPE_RULE,
  PORT_RULE,
  'Questions raised by builders and adversaries are yours to answer, not the person\'s. rdv questions <name> lists them; answer each by naming the line of the contract that settles it, or add a rule that does (marked EARNED), and record your answers with rdv settle <name> --answers <file>. Put to the person only a real choice about what the product should do that nothing written decides, as one plain question. Never hand them the list.',
  'End your report with the words you added and their standing, as rdv status prints it. A DRAFT is not verified: say so. Only the person declares something working as expected: put the words to them on a page and let rdv record what they press back (rdv accept --page --wait, in the background). Never write or send a rulings text yourself.',
];
// What the project's own settings add to the brief (rdv config), each only when it is not the default: hardening steps turned off,
// the coding agent let to attest words, and the agents the project starts its roles as. They come before HELD_OUT.
const STEP_NAMES = { attack: 'the adversarial pass', audit: 'the audit' };
const settingsRules = ({ attack = true, audit = true, settle = true, declareBy = 'person', agents = null }) => {
  const off = ['attack', 'audit'].filter((k) => ({ attack, audit })[k] === false).map((k) => STEP_NAMES[k]);
  return [
    ...(off.length ? [`This project turned off ${off.join(' and ')} (rdv config): rdv harden skips ${off.length === 1 ? 'it' : 'them'} and a word it hardens stops at PENDING. PENDING is not verified: say so, and never call such a word a candidate.`] : []),
    ...(settle === false ? ['This project turned the settler off (rdv config): rdv harden stages no settler, so every point raised is yours to answer, as the rule on questions says.'] : []),
    ...(declareBy === 'agent' ? ['This project lets you, the coding agent, attest a word (declare.by agent, rdv config): once a word stands as CANDIDATE or VERIFIED and you have checked it, you may record that with rdv attest <name> --note "<why>". It then stands as ATTESTED by the coding agent, no person has declared it: always say it so, never call it accepted, verified or working as expected, and still put it to the person on the page; only their declaration makes it ACCEPTED.'] : []),
    ...(typeof agents === 'string' && agents !== '' ? [agents] : []),
  ];
};
export function sessionBrief(mode, opts = {}) {
  const verifier = Boolean(opts.verifier); const own = settingsRules(opts);
  if (mode === 'vibe') return ['rederive is on for this project in vibe mode. Build this way without being asked, and without making the person learn any of it:',
    ...[...VIBE, ...own, ...(verifier ? [HELD_OUT] : [])].map((r, i) => `${i + 1}. ${r}`),
    'Speak in plain words: draft, rules, recorded answers. Do the work; explain the method only if asked.',
    'To turn this off for this project: rdv setup --here off'].join('\n');
  if (mode !== 'full' && mode !== 'locks') return '';
  const rules = [...(mode === 'full' ? [...COMMON, ...FULL_ONLY, ...TAIL] : [...COMMON, ...TAIL]), ...own, ...(verifier ? [HELD_OUT] : [])];
  return ['rederive is on for this project. Build this way without being asked, and without making the person learn any of it:',
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    'Speak in plain words: locked, verified, unchecked, recorded answers. Do the work; explain the method only if asked.',
    'To turn this off for this project: rdv setup --here off'].join('\n');
}
