// rdv config: one way to read and change rederive's settings. The two files are the ones cli/locks/config.mjs names (the one for every
// project, and the project's own, which wins). Everything decided here is a word under cli/words/config/: what a key may be (settingKind),
// how a file's value reads (settingRead), why a typed value is refused (settingFault), which value is in force and where it comes from
// (settingFrom), the line shown (settingLine), what a set writes (settingWrites), what a preset sets (presetSets). This file reads and
// writes the files and prints.
import { globalConfigPath, projectConfigPath, readGlobalConfig, readProjectConfig, writeConfig } from './config.mjs';
import { settingKind } from '../words/config/settingKind.mjs';
import { settingRead } from '../words/config/settingRead.mjs';
import { settingFault } from '../words/config/settingFault.mjs';
import { settingFrom } from '../words/config/settingFrom.mjs';
import { settingLine } from '../words/config/settingLine.mjs';
import { settingWrites } from '../words/config/settingWrites.mjs';
import { presetSets } from '../words/config/presetSets.mjs';
import { settingChanged } from '../words/config/settingChanged.mjs';
import { settingNotes } from '../words/config/settingNotes.mjs';
import { askSwitch } from '../words/config/askSwitch.mjs';
import { fileKeyLine } from '../words/config/fileKeyLine.mjs';
import { attestRefusal } from '../words/config/attestRefusal.mjs';
import { hardenIgnores } from '../words/config/hardenIgnores.mjs';
import { agentStartLine } from '../words/config/agentStartLine.mjs';
import { agentTypeNote } from '../words/config/agentTypeNote.mjs';
import { definitionCopy } from '../words/config/definitionCopy.mjs';
import { definitionFacts } from '../words/config/definitionFacts.mjs';
import { definitionPath } from '../words/config/definitionPath.mjs';
import { roleModels } from '../words/config/roleModels.mjs';
import { agentWrites } from '../words/config/agentWrites.mjs';
import { agentRefusal } from '../words/config/agentRefusal.mjs';
import { agentsBrief } from '../words/config/agentsBrief.mjs';
import { packageRoot } from '../lib/judge.mts';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';

export const SETTING_KEYS = ['mode', 'composition.decisions', 'effort.smallUpTo', 'effort.small.builders', 'effort.small.adversaries', 'effort.small.readers', 'effort.small.askers',
  'effort.full.builders', 'effort.full.adversaries', 'effort.full.readers', 'effort.full.askers', 'harden.ask', 'harden.attack', 'harden.audit', 'harden.settle', 'harden.strength', 'declare.by',
  ...['builder', 'composer', 'adversary', 'reader', 'asker', 'differ', 'settler', 'porter'].flatMap((r) => [`agents.${r}.type`, `agents.${r}.model`]), 'agents.all.model'];
export const AGENT_ROLES = ['builder', 'composer', 'adversary', 'reader', 'asker', 'differ', 'settler', 'porter'];
export const PRESET_NAMES = ['fast', 'balanced', 'full'];
export const CONFIG_USAGE = [
  '  rdv config',
  '                every setting of rederive: its value, where the value comes from (default, the file for every project, this',
  '                project\'s file) and what it does; and any key in those files that rdv does not know or cannot use',
  '  rdv config get <key>          rdv config set <key> <value> [--global]          rdv config unset <key> [--global]',
  '                read one setting, or change it in this project\'s .rederive/config.json (--global: ~/.rederive/config.json).',
  '                Keys are dotted (effort.small.askers). A value the key may not hold is refused',
  '  rdv config preset fast|balanced|full [--global]',
  '                write a named group of settings and print what changed; no preset changes who may declare a word or any agent',
  '  rdv config agents',
  '                every role rdv names agents for: the agent definition it is started as, that file, its model and tools, and how many',
  '                a small word and any other word get. rdv config set agents.<role>.model <model> (or agents.all.model) writes the',
  '                project\'s own copy of the plugin\'s definition, .claude/agents/rdv-<role>.md, with that model, and starts the role as it',
  '  rdv attest <name> --note "<why>"',
  '                where the project lets the coding agent attest a word (declare.by agent): not recorded by this version of rdv,',
  '                which says so and records nothing. Only a person declares a word working as expected: rdv accept',
];

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const at = (file, key) => key.split('.').reduce((v, part) => (isMap(v) && Object.hasOwn(v, part) ? v[part] : undefined), file);
/** Every key of a settings file that holds a value, dotted, with its value. An empty map holds nothing. */
const leaves = (v, prefix = '') => Object.entries(v).flatMap(([k, x]) => (isMap(x) ? leaves(x, `${prefix}${k}.`) : [[`${prefix}${k}`, x]]));
/** A file's value for a key as it would be typed, when the key may hold it; null when the file does not say or says what cannot be used. */
function usable(file, key) { const kind = settingKind(key); const raw = at(file ?? {}, key); if (kind === null || raw === undefined) return null;
  const read = settingRead(kind, raw); return read !== null && settingFault(key, kind, read) === null ? read : null; }
/** The agent definition a type names, read: where its file is (the project's .claude/agents, or the rederive plugin's agents, as shipped
 *  with this rdv), and what its front matter gives (definitionFacts; null when the file is not there or has no front matter). */
export function definitionOf(root, type) { const place = definitionPath(type); if (place === null) return { file: null, text: null, facts: null };
  const file = place.where === 'project' ? join(root, place.file) : join(packageRoot(), 'plugins', 'rederive', place.file); let text = null; try { text = readFileSync(file, 'utf8'); } catch { /* not there */ }
  return { file, text, facts: text === null ? null : definitionFacts(text) }; }
/** The agent a role is started as here, and whether the project names it (anything but the default). */
export function agentFor(root, role, env = process.env) { const now = settingNow(root, `agents.${role}.type`, env); return { type: now.value, set: now.from !== 'builtin' }; }
/** One setting as it is in force for a project: its value as typed, and where it comes from. A shorthand is worked out from what it stands for. */
export function settingNow(root, key, env = process.env) {
  if (key === 'agents.all.model') return { value: roleModels(AGENT_ROLES.map((r) => settingNow(root, `agents.${r}.model`, env).value)), from: 'definition' };
  if (agentWrites(key, '').length) { const d = definitionOf(root, agentFor(root, agentWrites(key, '')[0].role, env).type); return { value: d.facts === null ? 'missing' : d.facts.model ?? 'unset', from: 'definition' }; }
  if (key === 'harden.ask') return { value: askSwitch(Number(settingNow(root, 'effort.small.askers', env).value), Number(settingNow(root, 'effort.full.askers', env).value)), from: 'derived' };
  return settingFrom(usable(readProjectConfig(root), key), usable(readGlobalConfig(env), key), settingKind(key).fallback);
}
/** A top-level part of the settings as the files hold it, the project's over the one for every project, key by key. Nothing is checked:
 *  the commands that read "effort" and "composition" have their own words for what they make of it. */
export function rawSetting(root, top, env = process.env) {
  const over = (a, b) => (isMap(a) && isMap(b) ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Object.hasOwn(b, k) ? over(a[k], b[k]) : a[k]])) : b);
  const g = readGlobalConfig(env)?.[top], p = readProjectConfig(root)?.[top];
  return p === undefined ? g : g === undefined ? p : over(g, p);
}
/** "effort" as rdv harden reads it: the files' own values, the project's over the one for every project, less any whole number a setting
 *  may not hold (rdv config lists it as not used, so the default stands). What is not a whole number is left in: rdv harden refuses it. */
export function effortRaw(root, env = process.env) { const e = rawSetting(root, 'effort', env); if (!isMap(e)) return e; const kept = JSON.parse(JSON.stringify(e));
  for (const key of SETTING_KEYS.filter((k) => k.startsWith('effort.'))) { const raw = at({ effort: kept }, key); if (Number.isInteger(raw) && usable({ effort: kept }, key) === null) drop(kept, key.slice('effort.'.length)); }
  return kept; }
const stored = { whole: Number, onoff: (said) => said === 'on', choice: (said) => said };
function put(file, key, said) { const parts = key.split('.'); let m = file; for (const part of parts.slice(0, -1)) { if (!isMap(m[part])) m[part] = {}; m = m[part]; } m[parts.at(-1)] = stored[settingKind(key).holds](said); }
function drop(file, key) { const parts = key.split('.'); const chain = [file]; for (const part of parts.slice(0, -1)) { const next = chain.at(-1)[part]; if (!isMap(next)) return false; chain.push(next); }
  if (!Object.hasOwn(chain.at(-1), parts.at(-1))) return false; delete chain.at(-1)[parts.at(-1)];
  for (let i = chain.length - 1; i > 0; i--) if (!Object.keys(chain[i]).length) delete chain[i - 1][parts[i - 1]];   // a map left empty is not kept
  return true; }

function show(root, env) {
  const files = [['project file', projectConfigPath(root), readProjectConfig(root)], ['global file', globalConfigPath(env), readGlobalConfig(env)]];
  console.log('The settings of rederive for this project. Each line: the setting, its value, where the value comes from, what it does.');
  for (const key of SETTING_KEYS) { const kind = settingKind(key); const now = settingNow(root, key, env); console.log(settingLine({ key, value: now.value, from: now.from, about: kind.about, followed: kind.followed })); }
  console.log(`\n  project file: ${files[0][1]}${files[0][2] ? '' : ' (not there, or not JSON)'}\n  global file:  ${files[1][1]}${files[1][2] ? '' : ' (not there, or not JSON)'}`);
  const odd = files.flatMap(([where, , file]) => leaves(file ?? {}).map(([key, raw]) => fileKeyLine(where, key, JSON.stringify(raw) ?? 'nothing', settingKind(key), usable(file, key) !== null)).filter((l) => l !== null));
  if (odd.length) { console.log('\nIn the files, and not used:'); for (const l of odd) console.log(l); }
  console.log(`\nTo change one: rdv config set <key> <value>     To go back to the default: rdv config unset <key>     Presets: rdv config preset ${PRESET_NAMES.join(' | ')}`);
}
/** Write pairs (a key and a value as typed) to one file, and print what each setting was in force as and is now. */
function write(root, env, pairs, global) {
  for (const p of pairs) { const fault = settingFault(p.key, settingKind(p.key), p.value) ?? agentRefusal(p.key, p.value, existsSync(join(root, '.claude', 'agents', `${p.value}.md`)), global); if (fault !== null) return refuse(fault); }
  const defs = pairs.flatMap((p) => agentWrites(p.key, p.value)); if (defs.length) return writeAgents(root, env, defs);
  const path = global ? globalConfigPath(env) : projectConfigPath(root); const file = (global ? readGlobalConfig(env) : readProjectConfig(root)) ?? {};
  const each = pairs.flatMap((p) => settingWrites(p.key, p.value)); const was = each.map((p) => settingNow(root, p.key, env).value);
  for (const p of each) put(file, p.key, p.value);
  writeConfig(path, file); console.log(`Written to ${path}:`);
  each.forEach((p, i) => { const now = settingNow(root, p.key, env); console.log(`${settingChanged(p.key, was[i], now.value)}${now.value === p.value ? '' : `   (this project's own file says ${now.value}, and it wins)`}`); });
  for (const p of pairs) for (const note of settingNotes(settingKind(p.key), p.value)) console.log(note);
  return 0;
}
const refuse = (text) => { console.error(text); return 2; };
/** Give roles a model: each role's own definition in this project, .claude/agents/rdv-<role>.md, is written with it (its model line
 *  changed when the file is there, else a copy of the plugin's definition for the role, same tools and text, under the name rdv-<role>),
 *  and the role is started as it (agents.<role>.type in this project's file). A plugin's definition is never written. */
function writeAgents(root, env, defs) {
  const path = projectConfigPath(root); const file = readProjectConfig(root) ?? {}; const lines = [];
  for (const { role, model } of defs) { const was = settingNow(root, `agents.${role}.model`, env).value; const own = `rdv-${role}`; const mine = definitionOf(root, own);
    const from = mine.facts !== null ? mine : definitionOf(root, settingKind(`agents.${role}.type`).fallback); const text = from.text === null ? null : definitionCopy(from.text, own, model);
    if (text === null) return refuse(`rdv config: cannot write .claude/agents/${own}.md: ${from.file ?? 'the definition'} is not there or has no front matter.`);
    mkdirSync(join(root, '.claude', 'agents'), { recursive: true }); writeFileSync(join(root, '.claude', 'agents', `${own}.md`), text); put(file, `agents.${role}.type`, own);
    lines.push(`${settingChanged(`agents.${role}.model`, was, model)}   (${mine.facts !== null ? 'its model line changed' : `copied from ${from.file}, tools ${from.facts.tools ?? 'all (none named)'}`}: .claude/agents/${own}.md)`); }
  writeConfig(path, file); console.log(`Written to ${path} and .claude/agents/:`); for (const l of lines) console.log(l);
  console.log(`Each role named is now started as its own definition (agents.<role>.type rdv-<role>). Claude Code reads a changed .claude/agents file within seconds; the model there is used unless a model is passed when the agent is started.`);
  return 0; }
/** rdv config agents: every role, the definition it is started as, that file, its model and tools, and how many a small and any other word get. */
function showAgents(root, env) {
  console.log('The agents rdv names, role by role: the definition each is started as, its file, its model and tools, and how many a small word and any other word get (effort.*).');
  for (const role of AGENT_ROLES) { const t = settingNow(root, `agents.${role}.type`, env); const d = definitionOf(root, t.value); const n = (size) => settingKind(`effort.${size}.${role === 'adversary' ? 'adversaries' : `${role}s`}`) === null ? '-' : settingNow(root, `effort.${size}.${role === 'adversary' ? 'adversaries' : `${role}s`}`, env).value;
    console.log(`  ${role.padEnd(10)} ${t.value} (${({ builtin: 'default', global: 'global file', project: 'project file' })[t.from]})   ${d.file ?? '?'}${d.facts === null ? '   NOT THERE: an agent started by this name will not be found' : `   model ${d.facts.model ?? 'unset'}   tools ${d.facts.tools ?? 'all (none named)'}`}   small ${n('small')} / full ${n('full')}`); }
  console.log(`\nTo give a role a model: rdv config set agents.<role>.model sonnet|opus|haiku|fable|inherit (every role: agents.all.model). Back to the plugin's: rdv config unset agents.<role>.model`); return 0; }

/** rdv config [get <key> | set <key> <value> | unset <key> | preset <name>] [--global]. Answers the exit code. */
export function cmdConfig(args, root, env = process.env) {
  const global = args.includes('--global'); const [verb, key, value, ...more] = args.filter((a) => a !== '--global');
  const usage = `usage: rdv config      rdv config get <key>      rdv config set <key> <value> [--global]      rdv config unset <key> [--global]      rdv config preset ${PRESET_NAMES.join('|')} [--global]`;
  const VERBS = {
    get: () => { if (key === undefined || value !== undefined) return refuse(usage); const fault = settingFault(key, settingKind(key), settingKind(key)?.fallback ?? ''); if (fault !== null) return refuse(fault); console.log(settingNow(root, key, env).value); return 0; },
    set: () => (key === undefined || value === undefined || more.length ? refuse(usage) : write(root, env, [{ key, value }], global)),
    unset: () => { if (key === undefined || value !== undefined) return refuse(usage); const kind = settingKind(key); const fault = settingFault(key, kind, kind?.fallback ?? ''); if (fault !== null) return refuse(fault);
      if (agentWrites(key, '').length) return Math.max(...agentWrites(key, '').map((d) => cmdConfig(['unset', `agents.${d.role}.type`, ...(global ? ['--global'] : [])], root, env)));   // back to the plugin's: the role's type goes; its own file is left as it is
      const path = global ? globalConfigPath(env) : projectConfigPath(root); const file = (global ? readGlobalConfig(env) : readProjectConfig(root)) ?? {};
      const keys = settingWrites(key, kind.fallback).map((p) => p.key); const was = keys.map((k) => settingNow(root, k, env).value); const gone = keys.map((k) => drop(file, k));
      if (!gone.some(Boolean)) { console.log(`${path} does not set ${keys.join(' or ')}: nothing to take out. In force: ${keys.map((k) => `${k} ${settingNow(root, k, env).value}`).join(', ')}`); return 0; }
      writeConfig(path, file); console.log(`Taken out of ${path}:`); keys.forEach((k, i) => console.log(settingChanged(k, was[i], settingNow(root, k, env).value))); return 0; },
    preset: () => { if (key === undefined || value !== undefined) return refuse(usage); const pairs = presetSets(key); if (pairs === null) return refuse(`rdv config: there is no preset called ${key}. The presets are: ${PRESET_NAMES.join(', ')}.`);
      console.log(`Preset ${key}.`); return write(root, env, pairs, global); },
  };
  if (verb === undefined) { show(root, env); return 0; }
  if (verb === 'agents') return key === undefined ? showAgents(root, env) : refuse(usage);
  return Object.hasOwn(VERBS, verb) ? VERBS[verb]() : refuse(usage);
}

/** What rdv harden prints first about the hardening steps the project turned off (the word hardenIgnores). */
export function hardenTurnedOff(root, env = process.env) { return hardenIgnores(...['harden.attack', 'harden.audit', 'harden.settle'].map((k) => settingNow(root, k, env).value)); }
/** Which hardening steps the project has on (rdv config): the adversarial pass and the audit. */
export function hardenSwitches(root, env = process.env) { return { attack: settingNow(root, 'harden.attack', env).value === 'on', audit: settingNow(root, 'harden.audit', env).value === 'on' }; }
/** Why rdv attest refuses, from the project's setting (the word attestRefusal); null when it may record. */
export function attestWhyNot(root, name, standing, earned, note, env = process.env) { return attestRefusal(name, settingNow(root, 'declare.by', env).value, standing, earned, note); }

/** Whether a line of rdv harden names its own agent: where the project names one for the role, or the role's agent is not the
 *  re-emitter the first line names (a composition's builders are composers). */
export const namedOnLine = (root, role) => { const a = agentFor(root, role); return a.set || a.type !== 'rederive:sir-reemitter-cr'; };
/** One agent line of rdv harden's "start these agents" (the word agentStartLine). */
export const startLine = (root, role, label, path) => agentStartLine(label, path, agentFor(root, role).type, namedOnLine(root, role));
/** The line below a command's own "start these agents" text, when the project starts that role as its own definition (the word agentTypeNote). */
export function roleNote(root, role) { const a = agentFor(root, role); return agentTypeNote(role, a.type, a.set); }
/** The settings the session brief follows (sessionBrief): the hardening switches, who may declare, and the line about the agents the
 *  project starts its roles as (the word agentsBrief; null when it sets none). */
export function briefSettings(root, env = process.env) { const v = (k) => settingNow(root, k, env).value;
  const agents = agentsBrief(AGENT_ROLES.map((role) => { const a = agentFor(root, role, env); return { role, type: a.type, model: settingNow(root, `agents.${role}.model`, env).value, set: a.set }; }));
  return { attack: v('harden.attack') === 'on', audit: v('harden.audit') === 'on', settle: v('harden.settle') === 'on', declareBy: v('declare.by'), agents: agents[0] ?? null }; }
