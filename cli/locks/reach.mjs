// REACH: what a function can touch outside itself, read from what it imports and calls.
//
// Left alone, care goes where testing is cheap: the pure helper gets a lock because its answers are easy to record, and the
// function that talks to the database gets none because it needs the outside stood in for. Nobody chooses that. Reach is the
// other way round: it says which functions touch credentials, the network, a database, files, other processes, or define a
// route, so the ones that matter most are seen first, held or not.
//
// It is read from the text, never by running anything. A function reaches what it uses directly (a package it calls, fetch,
// a secret read from the environment) and what the functions it calls reach, in its own file and through the project's own
// imports. It is an over-reading on purpose: a name that is used counts, whether or not the call is ever made.
import { parse as parseJs } from 'acorn';

export const KINDS = ['credentials', 'network', 'processes', 'routes', 'database', 'files'];
/** Reach that makes a function worth holding whatever else is true of it: it handles secrets, opens a connection, starts a
 *  program or answers the outside. A database and files are what most of an application is made of; they count, and on their
 *  own they are not an alarm. */
export const STRONG = ['credentials', 'network', 'processes', 'routes'];

// A package or built-in, and what importing it reaches. The longest name that matches wins ("@aws-sdk/client-sts" before "@aws-sdk").
const MODULES = Object.entries({
  credentials: ['jsonwebtoken', 'jose', 'bcrypt', 'bcryptjs', 'argon2', 'passport', 'keytar', 'oauth', 'openid-client', 'next-auth', '@auth/core', '@clerk', 'iron-session',
    '@aws-sdk/client-sts', '@aws-sdk/client-iam', '@aws-sdk/client-secrets-manager', '@aws-sdk/client-kms', '@aws-sdk/credential-providers', '@google-cloud/secret-manager', '@azure/identity', '@azure/keyvault-secrets'],
  network: ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'undici', 'axios', 'got', 'node-fetch', 'cross-fetch', 'ky', 'superagent', 'request', 'ws', 'socket.io', 'socket.io-client',
    'nodemailer', '@sendgrid', 'twilio', 'stripe', 'openai', '@anthropic-ai', 'aws-sdk', '@aws-sdk', '@google-cloud', 'googleapis', '@azure', '@octokit', 'graphql-request', '@apollo/client', '@trpc/client', '@slack', 'amqplib', 'kafkajs', 'mqtt', '@supabase', 'firebase', 'firebase-admin'],
  processes: ['child_process', 'cluster', 'execa', 'shelljs', 'cross-spawn', 'node-pty', 'zx'],
  routes: ['express', 'fastify', 'koa', '@koa/router', 'hono', '@hapi/hapi', 'restify', '@nestjs/common', 'next/server', 'itty-router', 'polka'],
  database: ['pg', 'pg-promise', 'postgres', 'mysql', 'mysql2', 'mongodb', 'mongoose', 'redis', 'ioredis', '@prisma/client', 'knex', 'sequelize', 'typeorm', 'drizzle-orm', 'better-sqlite3', 'sqlite3', 'sqlite', 'kysely', 'mikro-orm', '@mikro-orm',
    '@supabase', 'firebase-admin', '@aws-sdk/client-dynamodb', '@aws-sdk/lib-dynamodb', '@google-cloud/firestore', '@elastic/elasticsearch', 'cassandra-driver', 'neo4j-driver', '@libsql/client', '@neondatabase/serverless', '@planetscale/database', '@upstash/redis'],
  files: ['fs', 'fs/promises', 'fs-extra', 'graceful-fs', 'glob', 'fast-glob', 'chokidar', 'rimraf', 'mkdirp', 'tmp', 'multer', '@aws-sdk/client-s3', '@google-cloud/storage'],
}).flatMap(([kind, names]) => names.map((n) => [n, kind]));

/** What importing a module reaches: the kinds, in KINDS order. A module nobody listed reaches nothing that is known. */
export function moduleReach(spec) {
  const name = String(spec).replace(/^node:/, ''); const kinds = new Set(); let best = 0;
  for (const [n] of MODULES) if ((name === n || name.startsWith(n + '/') || (n.startsWith('@') && !n.includes('/') && name.startsWith(n + '/'))) && n.length > best) best = n.length;
  // every listing of the longest matching name counts (firebase-admin is both the network and a database); a shorter name that
  // also matches adds what a more exact one does not rule out (the network for every @aws-sdk client)
  for (const [n, kind] of MODULES) if (name === n || name.startsWith(n + '/')) { if (n.length === best || kind === 'network') kinds.add(kind); }
  return KINDS.filter((k) => kinds.has(k));
}

// What a piece of code reaches by what it says, whatever it imports. Each is [kind, pattern, what to call it].
const TEXT = [
  ['network', /(?<![\w$.])fetch\s*\(/, 'fetch'],
  ['network', /\bnew\s+(?:WebSocket|XMLHttpRequest|EventSource)\b/, 'a socket or request made by hand'],
  ['credentials', /process\.env\s*(?:\.\s*|\[\s*['"`])[A-Za-z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|AUTH)[A-Za-z0-9_]*/i, 'a secret read from the environment'],
  ['credentials', /\b(?:authorization|x-api-key)\b\s*['"`]?\s*:/i, 'an authorization header'],
  ['processes', /(?<![\w$.])(?:execSync|spawnSync|execFileSync|execFile|spawn|fork)\s*\(/, 'a program started'],
  ['routes', /\b(?:app|router|server|api|route[sr]?)\s*\.\s*(?:get|post|put|patch|delete|all|use)\s*\(\s*['"`/]/, 'a route defined'],
  ['files', /\b(?:writeFile|appendFile|unlink|rmdir|rename|mkdir|createWriteStream|copyFile)(?:Sync)?\s*\(/, 'a file written'],
  ['database', /(?<![\w$])(?:sql|SQL)\s*`|\.(?:query|execute)\s*\(\s*['"`]\s*(?:select|insert|update|delete|with)\b/i, 'SQL sent'],
];
/** What a piece of code reaches by what it says: [{ kind, by }], one per kind, in KINDS order. */
export function textReach(src) {
  const found = new Map();
  for (const [kind, re, by] of TEXT) if (!found.has(kind) && re.test(src)) found.set(kind, by);
  return KINDS.filter((k) => found.has(k)).map((k) => ({ kind: k, by: found.get(k) }));
}

const isFn = (n) => n && (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionDeclaration');
const kids = (n) => Object.values(n).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
/** Every name used inside a node, and every package asked for by name inside it (require('x'), import('x')). */
function usedIn(node) {
  const names = new Set(), asked = new Set();
  const walk = (n) => {
    if (n.type === 'Identifier') names.add(n.name);
    if (n.type === 'JSXIdentifier') names.add(n.name);
    if (n.type === 'CallExpression' && n.callee?.type === 'Identifier' && n.callee.name === 'require' && n.arguments[0]?.type === 'Literal' && typeof n.arguments[0].value === 'string') asked.add(n.arguments[0].value);
    if (n.type === 'ImportExpression' && n.source?.type === 'Literal' && typeof n.source.value === 'string') asked.add(n.source.value);
    if (n.type === 'MemberExpression' && !n.computed) { walk(n.object); return; }   // a.b: only a is a name that is used
    if (n.type === 'Property' && !n.computed && !n.shorthand) { walk(n.value); return; }
    kids(n).forEach(walk);
  };
  walk(node);
  return { names: [...names], asked: [...asked] };
}

/** What one file's text says, for reach: the names it imports and from where, the things it declares at the top (each function,
 *  each method of a class as Class.method, each other top-level value) with the names each uses, and the names it exports.
 *  null when the text cannot be read as JavaScript. */
export function fileFacts(js) {
  let ast; try { ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, allowReturnOutsideFunction: true }); } catch { try { ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true, allowReturnOutsideFunction: true }); } catch { return null; } }
  const imports = [], things = {}, exported = new Set(); let rest = '';
  const add = (name, node, fn) => { if (!name) return; const u = usedIn(node); things[name] = { fn, names: u.names.filter((x) => x !== name), asked: u.asked, text: js.slice(node.start, node.end) }; };
  const pattern = (id, from, whole) => {   // const { a, b: c } = require('m')  /  const m = require('m')
    if (id.type === 'Identifier') imports.push({ local: id.name, imported: whole, from });
    else if (id.type === 'ObjectPattern') for (const p of id.properties) if (p.type === 'Property' && p.value.type === 'Identifier') imports.push({ local: p.value.name, imported: p.key.name ?? p.key.value, from });
  };
  const declare = (d) => {
    if (!d) return;
    if (d.type === 'FunctionDeclaration') add(d.id?.name, d, true);
    else if (d.type === 'ClassDeclaration') { add(d.id?.name, d, false); for (const m of d.body.body) if (m.type === 'MethodDefinition' && m.key?.name && m.kind !== 'constructor') add(`${d.id?.name}.${m.key.name}`, m.value, true); }
    else if (d.type === 'VariableDeclaration') for (const v of d.declarations) {
      const init = v.init; const req = init?.type === 'CallExpression' && init.callee?.name === 'require' && init.arguments[0]?.type === 'Literal' ? init.arguments[0].value : null;
      if (typeof req === 'string') { pattern(v.id, req, '*'); continue; }
      if (v.id.type === 'Identifier') add(v.id.name, init ?? v, isFn(init));
      else if (init) for (const n of usedIn(v.id).names) add(n, init, false);
    }
  };
  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') { const from = node.source.value;
      if (!node.specifiers.length) imports.push({ local: null, imported: null, from });
      for (const sp of node.specifiers) imports.push({ local: sp.local.name, imported: sp.type === 'ImportDefaultSpecifier' ? 'default' : sp.type === 'ImportNamespaceSpecifier' ? '*' : sp.imported.name ?? sp.imported.value, from });
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.source) { for (const sp of node.specifiers) { const local = `export:${sp.exported.name ?? sp.exported.value}`; imports.push({ local, imported: sp.local.name ?? sp.local.value, from: node.source.value }); things[sp.exported.name ?? sp.exported.value] = { fn: false, names: [local], asked: [], text: '' }; exported.add(sp.exported.name ?? sp.exported.value); } continue; }
      declare(node.declaration);
      for (const d of node.declaration?.declarations ?? []) for (const n of usedIn(d.id).names) exported.add(n);
      if (node.declaration?.id?.name) exported.add(node.declaration.id.name);
      for (const sp of node.specifiers) { const as = sp.exported.name ?? sp.exported.value, local = sp.local.name ?? sp.local.value; exported.add(as); if (as !== local && !Object.hasOwn(things, as)) things[as] = { fn: false, names: [local], asked: [], text: '' }; }
    } else if (node.type === 'ExportDefaultDeclaration') {
      const d = node.declaration; exported.add('default');
      if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') { declare(d.id ? d : { ...d, id: { name: 'default' } }); if (d.id) things.default = { fn: false, names: [d.id.name], asked: [], text: '' }; }
      else add('default', d, isFn(d));
    } else if (node.type === 'ExportAllDeclaration') imports.push({ local: null, imported: '*', from: node.source.value });
    else if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration' || node.type === 'VariableDeclaration') declare(node);
    else {   // module.exports = …, exports.x = …, and whatever else runs when the file is loaded
      const e = node.type === 'ExpressionStatement' ? node.expression : null; const left = e?.type === 'AssignmentExpression' ? js.slice(e.left.start, e.left.end) : '';
      const m = /^(?:module\.)?exports\.([A-Za-z_$][\w$]*)$/.exec(left);
      if (m) { exported.add(m[1]); if (!(e.right.type === 'Identifier' && e.right.name === m[1])) add(m[1], e.right, isFn(e.right)); }
      else if (left === 'module.exports' && e.right.type === 'ObjectExpression') for (const p of e.right.properties) { const k = p.key?.name ?? p.key?.value; if (!k) continue; exported.add(k); if (!(p.value?.type === 'Identifier' && p.value.name === k)) add(k, p.value ?? p, isFn(p.value)); }
      else if (left === 'module.exports') { exported.add('default'); add('default', e.right, isFn(e.right)); }
      else rest += js.slice(node.start, node.end) + '\n';
    }
  }
  const used = usedIn({ type: 'Program', body: ast.body.filter((n) => n.type === 'ExpressionStatement' || n.type === 'IfStatement' || n.type === 'TryStatement' || n.type === 'ForOfStatement' || n.type === 'ExpressionStatement') });
  return { imports, things, exported: [...exported], rest: { names: used.names, asked: used.asked, text: rest } };
}

/** The reach of the things a project's files declare.
 *  facts: path -> fileFacts (or null); resolve(fromPath, spec) -> the path of a project file that spec names, or null for a package.
 *  Answers reachOf(path, name) -> [{ kind, by }] in KINDS order: `by` is the nearest thing that explains it, in words. */
export function projectReach(facts, resolve) {
  const memo = new Map(), busy = new Set();
  const merge = (into, more, through) => { for (const r of more) if (!into.has(r.kind)) into.set(r.kind, through ? `${r.by}, through ${through}` : r.by); };
  const pkg = (spec) => moduleReach(spec).map((kind) => ({ kind, by: `the package ${String(spec).replace(/^node:/, '')}` }));
  // a whole file, as something imported for itself: what it does when loaded, and everything it declares
  const whole = (path) => { const f = facts.get(path); if (!f) return []; const key = `${path}\n*`; if (memo.has(key)) return memo.get(key); if (busy.has(key)) return []; busy.add(key);
    const out = new Map(); merge(out, of(path, null)); for (const n of Object.keys(f.things)) merge(out, of(path, n)); busy.delete(key);
    const list = KINDS.filter((k) => out.has(k)).map((k) => ({ kind: k, by: out.get(k) })); memo.set(key, list); return list; };
  // one thing of a file (null: what the file does when it is loaded)
  function of(path, name) {
    const f = facts.get(path); if (!f) return []; const t = name === null ? f.rest : has(f.things, name) ? f.things[name] : null; if (!t) return [];
    const key = `${path}\n${name ?? ''}`; if (memo.has(key)) return memo.get(key); if (busy.has(key)) return []; busy.add(key);
    const out = new Map(); merge(out, textReach(t.text));
    const from = (spec, imported) => { const to = resolve(path, spec); if (!to) return pkg(spec);
      const g = facts.get(to); if (!g) return [];
      // one thing of another file, and with it whatever that file does when it is loaded: importing the helper still opens the pool
      if (imported && imported !== '*' && has(g.things, imported)) { const both = new Map(); merge(both, of(to, imported)); merge(both, of(to, null)); return KINDS.filter((k) => both.has(k)).map((k) => ({ kind: k, by: both.get(k) })); }
      return whole(to); };
    for (const spec of t.asked) merge(out, from(spec, null), null);
    for (const n of t.names) {
      const imp = f.imports.find((i) => i.local === n);
      if (imp) { const to = resolve(path, imp.from); merge(out, from(imp.from, imp.imported), to ? shortPath(to) : null); continue; }
      if (n !== name && has(f.things, n)) merge(out, of(path, n), null);
    }
    if (name === null) {   // when the file is loaded: its loose statements, every top-level value it makes, and what it imports only for the effect
      for (const [n, th] of Object.entries(f.things)) if (!th.fn) merge(out, of(path, n), null);
      for (const imp of f.imports) if (imp.local === null) merge(out, from(imp.from, imp.imported), null); }
    busy.delete(key);
    const list = KINDS.filter((k) => out.has(k)).map((k) => ({ kind: k, by: out.get(k) })); memo.set(key, list); return list;
  }
  return (path, name) => of(path, name);
}
// a file's things are looked up by names taken from its text: `constructor` and `toString` are names like any other, never the object's own
const has = (o, k) => Object.hasOwn(o, k);
const shortPath = (p) => String(p).split(/[\\/]/).slice(-2).join('/');

/** One line of a reach listing, in words. */
export function reachWords(reach) { return reach.map((r) => r.kind).join(', '); }
/** Whether this reach alone makes a function worth holding. */
export function isStrong(reach) { return reach.some((r) => STRONG.includes(r.kind)); }
