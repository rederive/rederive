// Tests for cli/outside/sql.mjs: a SQL query treated as a function, answered by a real PostgreSQL.
// Run: npx tsx --test cli/sql-outside.test.mts
// Engine tests use RDV_TEST_PG (default postgresql://postgres:rdv@localhost:55440/postgres)
// and skip, with the reason, when no database answers there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  parseSchema, tablesIn, queryShape, enumerateStates, literal, bindParams, runQuery, engineVersion, sortedJson,
} from './outside/sql.mjs';

const PG = process.env.RDV_TEST_PG ?? 'postgresql://postgres:rdv@localhost:55440/postgres';
const psql = ['psql', PG];
let skipEngine: string | false = false;
try { await engineVersion(psql); } catch (e: any) { skipEngine = `no PostgreSQL at RDV_TEST_PG (${e.code}: ${e.message})`; }
const dbTest = (name: string, fn: () => Promise<void>) => test(name, { skip: skipEngine }, fn);
const sqlOut = (q: string) => execFileSync('psql', [PG, '-XAtc', q], { encoding: 'utf8' }).trim();

// A realistic schema: enum type, serial / identity keys, FK chain, composite key, comments, quoting.
const SHOP = `
-- shop schema, as a pg_dump-ish file
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE public.order_status AS ENUM ('new', 'paid', 'it''s shipped');
CREATE TABLE IF NOT EXISTS public."users" (
  id serial PRIMARY KEY,
  email varchar(40) NOT NULL UNIQUE,
  "Display Name" text,             -- quoted identifier keeps its case
  active bool DEFAULT true,
  created timestamp with time zone DEFAULT now(),
  score double precision
);
/* orders /* nested comment */ still a comment */
CREATE TABLE orders (
  id bigint GENERATED ALWAYS AS IDENTITY,
  user_id int4 NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  status order_status NOT NULL DEFAULT 'new',
  total numeric(10,2) CHECK (total > -99999999 AND total <= 99999999.99),
  tags text[],
  meta jsonb,
  CONSTRAINT orders_pk PRIMARY KEY (id)
);
CREATE TABLE products (sku character varying(12) PRIMARY KEY, price decimal(8, 2) NOT NULL, ref uuid);
CREATE TABLE order_items (
  order_id bigint NOT NULL,
  line_no int NOT NULL,
  sku varchar(12),
  qty integer NOT NULL DEFAULT 1,
  PRIMARY KEY (order_id, line_no),
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
);
CREATE INDEX order_items_sku ON order_items (sku);
ALTER TABLE ONLY order_items ADD CONSTRAINT order_items_sku_fk FOREIGN KEY (sku) REFERENCES products (sku);
ALTER TABLE products ADD CONSTRAINT products_ref_key UNIQUE (ref);
CREATE FUNCTION f() RETURNS int LANGUAGE plpgsql AS $fn$ BEGIN EXECUTE 'CREATE TABLE not_a_table (x int)'; COMMIT; RETURN 1; END $fn$;
`;

test('parseSchema reads a realistic four-table schema with an enum', () => {
  const s = parseSchema(SHOP);
  assert.deepEqual(s.tables.map((t: any) => t.name), ['users', 'orders', 'products', 'order_items']);
  const [users, orders, products, items] = s.tables;
  const col = (t: any, n: string) => t.columns.find((c: any) => c.name === n);
  assert.deepEqual(users.primaryKey, ['id']);
  assert.deepEqual(users.uniques, [['email']]);
  assert.equal(col(users, 'id').type, 'integer');
  assert.equal(col(users, 'id').hasDefault, true);
  assert.equal(col(users, 'id').notNull, true);
  assert.equal(col(users, 'email').type, 'varchar');
  assert.equal(col(users, 'email').notNull, true);
  assert.equal(col(users, 'email').unique, true);
  assert.equal(col(users, 'Display Name').type, 'text');
  assert.equal(col(users, 'Display Name').notNull, false);
  assert.equal(col(users, 'active').type, 'boolean');
  assert.equal(col(users, 'created').type, 'timestamptz');
  assert.equal(col(users, 'score').type, 'float8');
  assert.equal(col(orders, 'id').type, 'bigint');
  assert.equal(col(orders, 'id').hasDefault, true);
  assert.deepEqual(orders.primaryKey, ['id']);
  assert.equal(col(orders, 'id').primaryKey, true);
  assert.deepEqual(col(orders, 'user_id').references, { table: 'users', column: 'id' });
  assert.equal(col(orders, 'user_id').type, 'integer');
  assert.equal(col(orders, 'status').type, 'enum');
  assert.deepEqual(col(orders, 'status').values, ['new', 'paid', "it's shipped"]);
  assert.equal(col(orders, 'total').type, 'numeric');
  assert.equal(col(orders, 'tags').type, 'text[]');
  assert.equal(col(orders, 'meta').type, 'jsonb');
  assert.equal(col(products, 'sku').type, 'varchar');
  assert.equal(col(products, 'price').type, 'numeric');
  assert.deepEqual(products.uniques, [['ref']]);
  assert.deepEqual(items.primaryKey, ['order_id', 'line_no']);
  assert.deepEqual(col(items, 'order_id').references, { table: 'orders', column: 'id' });
  assert.deepEqual(col(items, 'sku').references, { table: 'products', column: 'sku' }, 'ALTER TABLE ADD FOREIGN KEY is applied');
  assert.equal(col(items, 'qty').hasDefault, true);
  assert.equal(s.tables.some((t: any) => t.name === 'not_a_table'), false, 'text inside a dollar-quoted body is not DDL');
});

test('parseSchema normalises type spellings and handles odd forms', () => {
  const s = parseSchema(`
    create table if not exists app.t (
      a int8, b int, c character varying(5), d decimal, e timestamp(3) without time zone,
      f bigserial, g "char", h integer[], i varchar(10) ARRAY, j date not null,
      k smallint generated by default as identity (start with 10),
      l numeric(6,2) generated always as (k * 2) stored,
      m text collate "C" default 'x' not null,
      CHECK (a > 0), unique (b, c)
    );
    alter table app.t alter column b set not null;
    create unique index t_j on t (j);
  `);
  const t = s.tables[0];
  const ty = Object.fromEntries(t.columns.map((c: any) => [c.name, c.type]));
  assert.deepEqual(ty, { a: 'bigint', b: 'integer', c: 'varchar', d: 'numeric', e: 'timestamp', f: 'bigint', g: 'char',
    h: 'integer[]', i: 'varchar[]', j: 'date', k: 'smallint', l: 'numeric', m: 'text' });
  assert.equal(t.name, 't');
  assert.equal(t.columns.find((c: any) => c.name === 'f').hasDefault, true);
  assert.equal(t.columns.find((c: any) => c.name === 'k').hasDefault, true);
  assert.equal(t.columns.find((c: any) => c.name === 'l').generated, true);
  assert.equal(t.columns.find((c: any) => c.name === 'm').notNull, true);
  assert.equal(t.columns.find((c: any) => c.name === 'b').notNull, true, 'ALTER COLUMN SET NOT NULL applied');
  assert.deepEqual(t.uniques, [['b', 'c'], ['j']]);
  assert.throws(() => parseSchema('create table x (like y)'), /LIKE/);
  assert.throws(() => parseSchema('create table x (a int) inherits (y)'), /INHERITS/);
  assert.throws(() => parseSchema("create table x (a int, b text 'oops"), /unterminated/);
});

test('tablesIn ignores strings, comments, dollar bodies and CTE names', () => {
  const s = parseSchema(SHOP);
  assert.deepEqual(tablesIn(`select * from orders o join USERS u on u.id = o.user_id`, s), ['users', 'orders']);
  assert.deepEqual(tablesIn(`select 'from users' , $$ products $$, "x" from orders -- order_items\n /* products */`, s), ['orders']);
  assert.deepEqual(tablesIn(`with recent as (select * from orders) select * from recent`, s), ['orders']);
  // A CTE named like a table shadows it after its body; the body itself reads the real table.
  assert.deepEqual(tablesIn(`with users as (select 1 as id) select * from users`, s), []);
  assert.deepEqual(tablesIn(`with users as (select * from users where active) select * from users`, s), ['users']);
  assert.deepEqual(tablesIn(`insert into public.order_items (order_id, line_no) select id, 1 from orders`, s), ['orders', 'order_items']);
  assert.deepEqual(tablesIn(`delete from products where sku = E'it\\'s users'`, s), ['products']);
  assert.deepEqual(tablesIn(`select "Users" from x`, s), [], 'a quoted identifier keeps its case');
});

test('queryShape: kind, RETURNING, outer ORDER BY, highest $n', () => {
  assert.deepEqual(queryShape('select * from t order by a'), { kind: 'select', returning: false, ordered: true, params: 0 });
  assert.deepEqual(queryShape('select * from (select * from t order by a) s'), { kind: 'select', returning: false, ordered: false, params: 0 });
  assert.equal(queryShape('select row_number() over (order by a), string_agg(b, \',\' order by b) from t group by a').ordered, false);
  assert.equal(queryShape('with x as (select * from t order by a) select * from x').ordered, false);
  assert.equal(queryShape('with x as (select 1) select * from x order by 1;').ordered, true);
  assert.equal(queryShape("select 'order by' from t -- order by a").ordered, false);
  assert.equal(queryShape('select a from t union select b from u order by 1').ordered, true);
  assert.deepEqual(queryShape('with d as (delete from t returning *) insert into u select * from d returning id'),
    { kind: 'insert', returning: true, ordered: false, params: 0 });
  assert.deepEqual(queryShape("update t set a = $2 where b = $1 and c = '$9' and d = $x$ $7 $x$"), { kind: 'update', returning: false, ordered: false, params: 2 });
  assert.equal(queryShape('delete from t where a = $3 returning a').returning, true);
  assert.equal(queryShape('/* $5 */ select a$1 from t').params, 0, '$1 inside a longer token and in comments is no parameter');
  assert.equal(queryShape('vacuum t').kind, 'other');
  assert.equal(queryShape('(select 1) order by 1').kind, 'select');
});

test('literal and bindParams quote safely', () => {
  const evil = "'); DROP SCHEMA public CASCADE; --";
  assert.equal(literal(evil, 'text'), "'''); DROP SCHEMA public CASCADE; --'");
  assert.equal(literal(null, 'integer'), 'NULL');
  assert.equal(literal(-3, null), '(-3)');
  assert.equal(literal(true, null), 'TRUE');
  assert.equal(literal('12.50', 'numeric'), "'12.50'");
  assert.equal(literal({ a: "it's" }, 'jsonb'), `'{"a":"it''s"}'`);
  assert.equal(literal('plain', 'json'), `'"plain"'`);
  assert.equal(literal(['a"b', null, 'c\\d'], 'text[]'), `'{"a\\"b",NULL,"c\\\\d"}'`);
  assert.equal(literal(new Uint8Array([0, 255]), 'bytea'), "'\\x00ff'");
  assert.throws(() => literal('a\u0000b', 'text'), /NUL/);
  assert.throws(() => literal('\ud800', 'text'), /surrogate/);
  assert.equal(bindParams('select $1, $2, \'$1\', "$1", $1x, $q$ $2 $q$ -- $3', ['a', 2]),
    "select 'a', 2, '$1', \"$1\", $1x, $q$ $2 $q$ -- $3");
  assert.equal(bindParams('select 5-$1', [-1]), 'select 5-(-1)', 'a negative never forms a -- comment');
  assert.throws(() => bindParams('select $2', ['a']), (e: any) => e.code === 'RDV_PARAM_MISSING');
  assert.equal(bindParams('select $1', [null]), 'select NULL');
});

test('enumerateStates: constraints hold, every variant appears, deterministic', () => {
  const s = parseSchema(SHOP);
  const states = enumerateStates(s, ['order_items']);
  assert.deepEqual(states, enumerateStates(s, ['order_items']), 'same input, same output');
  assert.deepEqual(Object.keys(states[0].state), ['users', 'orders', 'products', 'order_items'], 'FK parents are pulled in, parents first');
  assert.ok(states.every((x: any) => Object.values(x.state).every((r: any) => r.length === 0)) === false);
  assert.ok(Object.values(states[0].state).every((r: any) => r.length === 0), 'the all-empty state comes first');
  const byName = new Map(s.tables.map((t: any) => [t.name, t]));
  const seen = new Set<string>();
  for (const { label, state } of states) {
    assert.equal(typeof label, 'string');
    for (const [tn, rows] of Object.entries(state) as [string, any[]][]) {
      const t: any = byName.get(tn);
      seen.add(`${tn}:${rows.length}:${label.includes(`${tn}: one row, nullable`)}`);
      for (const r of rows) for (const c of t.columns) {
        if (c.notNull) assert.notEqual(r[c.name], null, `${label}: ${tn}.${c.name} is NOT NULL`);
        if (c.type === 'enum' && r[c.name] !== null) assert.ok(c.values.includes(r[c.name]));
      }
      for (const u of [t.primaryKey, ...t.uniques]) {
        const keys = rows.filter((r) => u.every((c: string) => r[c] !== null)).map((r) => sortedJson(u.map((c: string) => r[c])));
        assert.equal(new Set(keys).size, keys.length, `${label}: ${tn}(${u}) is unique`);
      }
      for (const fk of t.foreignKeys) {
        for (const r of rows) {
          if (fk.columns.some((c: string) => r[c] === null)) continue;
          const parent = state[fk.table];
          assert.ok(parent.some((p: any) => fk.refColumns.every((rc: string, k: number) => p[rc] === r[fk.columns[k]])),
            `${label}: ${tn}(${fk.columns}) points at an existing ${fk.table} row`);
        }
        if (state[fk.table].length === 0) assert.equal(rows.length, 0, `${label}: ${tn} is empty when ${fk.table} is`);
      }
    }
  }
  for (const tn of ['users', 'orders', 'products', 'order_items']) {
    assert.ok(seen.has(`${tn}:0:false`) && seen.has(`${tn}:1:false`) && seen.has(`${tn}:1:true`) && seen.has(`${tn}:3:false`), `${tn}: all variants appear`);
  }
  // Three-row variant: boundary values and a duplicate in a non-key column.
  const users = states[1].state.users;
  assert.equal(users.length, 3);
  assert.deepEqual(users.map((u: any) => u.email).sort(), ['', 'it\'s "q" \\ ünï 漢字 🙂', 'z'.repeat(40)].sort());
  assert.equal(users[0]['Display Name'], users[2]['Display Name'], 'duplicate value for grouping');
  assert.deepEqual(users.map((u: any) => u.active), [false, true, false]);
  // A small schema gets the full cross product (3 x 3 = 9 <= cap), and a cap of 4 does not.
  const small = parseSchema('create table a (id int primary key, v text not null); create table b (id int primary key, w int not null)');
  assert.equal(enumerateStates(small, ['a', 'b']).length, 9);
  assert.ok(enumerateStates(small, ['a', 'b'], { cap: 4 }).length < 9);
  assert.throws(() => enumerateStates(small, ['nope']), /not in the schema/);
});

dbTest('engineVersion reports the server version', async () => {
  assert.match(await engineVersion(psql), /^PostgreSQL \d+\.\d+/);
});

dbTest('every enumerated state actually inserts', async () => {
  const s = parseSchema(SHOP);
  const states = enumerateStates(s, ['order_items']);
  for (const { label, state } of states) {
    const { rows } = await runQuery({ psql, ddl: SHOP, query: 'select (select count(*) from users) u, (select count(*) from orders) o, (select count(*) from order_items) i', state });
    assert.deepEqual(rows, [{ u: state.users.length, o: state.orders.length, i: state.order_items.length }], label);
  }
});

const PEOPLE = 'create table people (id int primary key, name text not null, email text unique)';
const people = { people: [{ id: 2, name: 'b', email: null }, { id: 1, name: 'c', email: 'x@y' }, { id: 3, name: 'a', email: 'z@y' }] };

dbTest('select: unordered rows are sorted canonically, ordered rows keep engine order', async () => {
  const un = await runQuery({ psql, ddl: PEOPLE, query: 'select name, id from people', state: people });
  assert.deepEqual(un, { rows: [{ id: 1, name: 'c' }, { id: 2, name: 'b' }, { id: 3, name: 'a' }], after: null, count: 3 });
  const ord = await runQuery({ psql, ddl: PEOPLE, query: 'select name from people order by name desc', state: people });
  assert.deepEqual(ord.rows, [{ name: 'c' }, { name: 'b' }, { name: 'a' }]);
  const p = await runQuery({ psql, ddl: PEOPLE, query: 'select id from people where name = $1 or id = $2 order by id', params: ['a', 1], state: people });
  assert.deepEqual(p.rows, [{ id: 1 }, { id: 3 }]);
  const empty = await runQuery({ psql, ddl: PEOPLE, query: 'select * from people' });
  assert.deepEqual(empty.rows, []);
});

dbTest('a join with aggregates matches a hand computation over every enumerated state', async () => {
  const s = parseSchema(SHOP);
  const q = `select u.id, count(o.id)::int as n, coalesce(sum(o.total), 0) as total
             from users u left join orders o on o.user_id = u.id group by u.id`;
  for (const { label, state } of enumerateStates(s, ['orders'])) {
    const { rows } = await runQuery({ psql, ddl: SHOP, query: q, state });
    const want = state.users.map((u: any) => {
      const mine = state.orders.filter((o: any) => o.user_id === u.id);
      const total = mine.reduce((a: number, o: any) => a + (o.total === null ? 0 : Number(o.total)), 0);
      return { id: u.id, n: mine.length, total };
    }).sort((a: any, b: any) => (sortedJson(a) < sortedJson(b) ? -1 : 1));
    assert.deepEqual(rows, want, label);
  }
});

dbTest('insert / update / delete, with and without RETURNING, report the state left behind', async () => {
  const ins = await runQuery({ psql, ddl: PEOPLE, query: "insert into people values (4, 'd', null)", state: people });
  assert.equal(ins.rows, null);
  // Sorted by canonical JSON text (keys sorted, so "email" leads): strings before null.
  assert.deepEqual(ins.after.people.map((r: any) => r.id), [1, 3, 2, 4]);
  const insR = await runQuery({ psql, ddl: PEOPLE, query: 'insert into people (id, name) values ($1, $2), (5, $2) returning id, name', params: [4, 'q'], state: people });
  assert.deepEqual(insR.rows, [{ id: 4, name: 'q' }, { id: 5, name: 'q' }]);
  assert.equal(insR.after.people.length, 5);
  const upd = await runQuery({ psql, ddl: PEOPLE, query: "update people set name = name || '!' where id > 1", state: people });
  assert.equal(upd.rows, null);
  assert.deepEqual(upd.after.people.map((r: any) => r.name).sort(), ['a!', 'b!', 'c']);
  const del = await runQuery({ psql, ddl: PEOPLE, query: 'delete from people where email is null returning *', state: people });
  assert.deepEqual(del.rows, [{ id: 2, name: 'b', email: null }]);
  assert.deepEqual(del.after.people.map((r: any) => r.id), [1, 3]);
  // A cascade changes a table the statement does not name; it is reported too.
  const s = parseSchema(SHOP);
  const st = enumerateStates(s, ['order_items'])[1].state;
  const casc = await runQuery({ psql, ddl: SHOP, query: 'delete from users', state: st });
  assert.deepEqual(Object.keys(casc.after), ['users', 'orders', 'order_items']);
  assert.ok(Object.values(casc.after).every((r: any) => r.length === 0));
  // A serial key keeps counting after the state rows, as if they were inserted normally.
  const ser = await runQuery({ psql, ddl: SHOP, query: "insert into users (email) values ('new@x') returning id", state: st });
  assert.deepEqual(ser.rows, [{ id: Math.max(...st.users.map((u: any) => u.id)) + 1 }]);
});

dbTest('SQL errors reject with the SQLSTATE and the engine message', async () => {
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1/0 as x' }),
    (e: any) => e.code === '22012' && e.message === 'division by zero' && !e.setup);
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: "insert into people values (1, 'dup', null)", state: people }),
    (e: any) => e.code === '23505' && /duplicate key value violates unique constraint/.test(e.message) && /Key \(id\)=\(1\)/.test(e.detail));
  await assert.rejects(runQuery({ psql, ddl: 'create table t (a int', query: 'select 1' }),
    (e: any) => e.code === '42601' && e.setup === true && /running the schema DDL/.test(e.message));
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1', state: { people: [{ id: 1, name: null }] } }),
    (e: any) => e.code === '23502' && e.setup === true && /state rows for table "people"/.test(e.message));
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1 as a, 2 as a' }), (e: any) => e.code === 'RDV_DUPLICATE_COLUMN');
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1; select 2' }), (e: any) => e.code === 'RDV_UNSUPPORTED');
  await assert.rejects(runQuery({ psql, ddl: PEOPLE + '; commit', query: 'select 1' }), (e: any) => e.code === 'RDV_UNSAFE_SQL');
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select pg_sleep(5)', timeoutMs: 700 }), (e: any) => e.code === 'ENGINE_TIMEOUT');
});

dbTest('hostile values round-trip exactly and break nothing', async () => {
  const evil = "'); DROP SCHEMA public CASCADE; --";
  const weird = 'back\\slash :foo \\gexec \\! echo hi $$ $x$ "dq" \n newline ünï 🙂';
  const r = await runQuery({ psql, ddl: PEOPLE, query: 'select name, email, $1::text as p, $2::text as w from people', params: [evil, weird],
    state: { people: [{ id: 1, name: evil, email: weird }] } });
  assert.deepEqual(r.rows, [{ name: evil, email: weird, p: evil, w: weird }]);
  const lit = await runQuery({ psql, ddl: PEOPLE, query: "select 'a\\b :foo \\! echo hi' as s, E'tab\\there' as t" });
  assert.deepEqual(lit.rows, [{ s: 'a\\b :foo \\! echo hi', t: 'tab\there' }]);
  assert.equal(sqlOut("select count(*) from pg_namespace where nspname = 'public'"), '1');
  // Numbers a JS double cannot hold come back as exact text, never rounded.
  const n = await runQuery({ psql, ddl: '', query: 'select 12345678901234567890::numeric as big, 9007199254740993::bigint as b, 1.50::numeric as p, 0.1::float8 as f' });
  assert.deepEqual(n.rows, [{ big: '12345678901234567890', b: '9007199254740993', p: 1.5, f: 0.1 }]);
});

dbTest('count: rows affected by one execution, with or without RETURNING', async () => {
  const upd = await runQuery({ psql, ddl: PEOPLE, query: 'update people set name = name where id >= 2', state: people });
  assert.equal(upd.count, 2);
  assert.equal(upd.rows, null);
  const updR = await runQuery({ psql, ddl: PEOPLE, query: 'update people set name = upper(name) where id >= $1 returning id', params: [2], state: people });
  assert.equal(updR.count, 2);
  assert.deepEqual(updR.rows, [{ id: 2 }, { id: 3 }]);
  const del = await runQuery({ psql, ddl: PEOPLE, query: 'delete from people where id > 99', state: people });
  assert.equal(del.count, 0);
  const delR = await runQuery({ psql, ddl: PEOPLE, query: 'delete from people where id > 99 returning *', state: people });
  assert.deepEqual([delR.count, delR.rows], [0, []]);
  const ins = await runQuery({ psql, ddl: PEOPLE, query: "insert into people values (7, 'x', null), (1, 'dup', null) on conflict (id) do nothing", state: people });
  assert.equal(ins.count, 1, 'ON CONFLICT DO NOTHING counts only the inserted row');
  const wq = await runQuery({ psql, ddl: PEOPLE, query: 'with gone as (delete from people where id = 1 returning id) update people set name = $1 where id <> all (select id from gone)', params: ['w'], state: people });
  assert.equal(wq.count, 2);
  // The statement runs once: a sequence it advances shows a single step.
  const seq = await runQuery({ psql, ddl: 'create sequence s; create table t (a int)', query: "insert into t select nextval('s') from generate_series(1, 3)" });
  assert.deepEqual([seq.count, seq.after.t.map((r: any) => r.a)], [3, [1, 2, 3]]);
  const sel = await runQuery({ psql, ddl: PEOPLE, query: 'select id from people', state: people });
  assert.equal(sel.count, 3);
});

dbTest('prelude statements run after the state and before the query', async () => {
  const one = { people: [{ id: 1, name: 'a', email: null }] };
  const r = await runQuery({ psql, ddl: PEOPLE, state: one, query: 'select count(*)::int as n from people',
    prelude: [{ query: 'insert into people values ($1, $2, null)', params: [2, 'b'] }] });
  assert.deepEqual(r.rows, [{ n: 2 }]);
  const two = await runQuery({ psql, ddl: PEOPLE, state: one, query: 'update people set name = $1 where id = 2 returning name', params: ['z'],
    prelude: [{ query: "insert into people values (2, 'b', null)" }, { query: 'select * from people' }, { query: "update people set email = 'e' where id = 1" }] });
  assert.deepEqual([two.rows, two.count, two.after.people.map((p: any) => p.email)], [[{ name: 'z' }], 1, ['e', null]]);
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, state: one, query: 'select 1 as x',
    prelude: [{ query: "insert into people values (2, 'b', null)" }, { query: "insert into people values (1, 'dup', null)" }] }),
    (e: any) => e.code === '23505' && e.prelude === 1 && !e.setup);
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1 as x', prelude: [{ query: 'select $1' }] }),
    (e: any) => e.code === 'RDV_PARAM_MISSING' && e.prelude === 0);
  await assert.rejects(runQuery({ psql, ddl: PEOPLE, query: 'select 1 as x', prelude: [{ query: 'commit' }] }),
    (e: any) => e.code === 'RDV_UNSAFE_SQL' && e.prelude === 0);
});

dbTest('nothing persists: every run rolls back and leaves no schema', async () => {
  await runQuery({ psql, ddl: SHOP, query: "insert into users (email) values ('a')", state: {} });
  await runQuery({ psql, ddl: PEOPLE, query: 'select 1/0' }).catch(() => {});
  await runQuery({ psql, ddl: PEOPLE, query: 'select pg_sleep(5)', timeoutMs: 500 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 300)); // let the killed session's backend finish
  assert.equal(sqlOut("select count(*) from pg_namespace where nspname like 'rdv\\_%'"), '0');
  assert.equal(sqlOut("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in ('users','orders','people')"), '0');
  assert.equal(sqlOut("select count(*) from pg_type where typname = 'order_status'"), '0');
});

dbTest('an unreachable database rejects with ENGINE_UNREACHABLE', async () => {
  const dead = ['psql', 'postgresql://postgres:rdv@127.0.0.1:1/postgres'];
  await assert.rejects(runQuery({ psql: dead, ddl: PEOPLE, query: 'select 1' }), (e: any) => e.code === 'ENGINE_UNREACHABLE');
  await assert.rejects(engineVersion(dead), (e: any) => e.code === 'ENGINE_UNREACHABLE');
  await assert.rejects(engineVersion(['no-such-psql-binary-xyz']), (e: any) => e.code === 'ENGINE_UNREACHABLE');
});

dbTest('parallel runs do not collide', async () => {
  const mk = (n: number) => ({ people: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `p${i}`, email: null })) });
  const runs = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => runQuery({ psql, ddl: PEOPLE, query: 'insert into people values (100, $1, null) returning id', params: [`n${n}`], state: mk(n) })));
  runs.forEach((r, k) => {
    assert.deepEqual(r.rows, [{ id: 100 }]);
    assert.equal(r.after.people.length, k + 2);
  });
});

// ---------------------------------------------------------------------------
// Defects found in review (one block per defect; each input is the repro).
// ---------------------------------------------------------------------------

const leftovers = () => sqlOut(`select (select count(*) from pg_namespace where nspname like 'rdv\\_%') || '/' ||
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public')`);

dbTest('D1/D2: row and after-state reads cannot be shadowed by user names', async () => {
  const ddl = `create table t (t int primary key, q text, r text, x int, j int, n int, k int, rdv int, "row" int, json int);
    create table q (q int primary key, x int); create table "row" ("row" int primary key, t int); create table json (json int primary key, r int);
    create table rdv (rdv int primary key, x int)`;
  const state = { t: [{ t: 1, q: 'a', r: 'b', x: 2, j: 3, n: 4, k: 5, rdv: 6, row: 7, json: 8 }], q: [{ q: 1, x: 2 }], row: [{ row: 1, t: 2 }],
    json: [{ json: 1, r: 2 }], rdv: [{ rdv: 1, x: 2 }] };
  const upd = await runQuery({ psql, ddl, query: 'update t set q = $1', params: ['z'], state });
  assert.deepEqual(upd.after.t, [{ t: 1, q: 'z', r: 'b', x: 2, j: 3, n: 4, k: 5, rdv: 6, row: 7, json: 8 }]);
  for (const name of ['q', 'row', 'json', 'rdv']) {
    const r = await runQuery({ psql, ddl, query: `delete from "${name}" where false`, state });
    assert.deepEqual(r.after[name], state[name as keyof typeof state], `after-state of table ${name}`);
  }
  // Result columns named like every alias or CTE the wrapper uses.
  const sel = await runQuery({ psql, ddl, query: 'select t as x, q as j, r as n, 1 as k, 2 as __rdv_q, 3 as rdv_q, t as "row" from t', state });
  assert.deepEqual(sel.rows, [{ x: 1, j: 'a', n: 'b', k: 1, __rdv_q: 2, rdv_q: 3, row: 1 }]);
  for (const alias of ['x', '__rdv_q', 'j']) {
    const one = await runQuery({ psql, ddl: '', query: `select json_build_object('a', 1) as ${alias}` });
    assert.deepEqual(one.rows, [{ [alias]: { a: 1 } }], `a lone column named ${alias}`);
  }
});

dbTest('D3: a -- comment ends at \\r as in PostgreSQL; ambiguous text is refused', async () => {
  const q = 'select id from items --\rorder by id desc\nlimit 3';
  assert.equal(queryShape(q).ordered, true);
  const r = await runQuery({ psql, ddl: 'create table items (id int)', query: q, state: { items: [{ id: 1 }, { id: 2 }, { id: 3 }] } });
  assert.deepEqual(r.rows, [{ id: 3 }, { id: 2 }, { id: 1 }]);
  await assert.rejects(runQuery({ psql, ddl: 'create table items (id int); -- note\rCOMMIT;\ncreate table more (x int);', query: 'select 1 as x' }),
    (e: any) => e.code === 'RDV_UNSAFE_SQL');
  await assert.rejects(runQuery({ psql, ddl: 'create table items (id int)', query: 'select 1 as x',
    prelude: [{ query: 'update items set id = 1 --\r; commit; select 1\nwhere true' }] }), (e: any) => e.code === 'RDV_UNSUPPORTED' && e.prelude === 0);
  assert.throws(() => queryShape('select 1\u000b'), (e: any) => e.code === 'RDV_SQL_LEX');
  assert.throws(() => queryShape("select $1e'\\'; commit; --'"), (e: any) => e.code === 'RDV_SQL_LEX');
  // Unicode spaces are identifier characters to PostgreSQL, so NBSP+E' is no E'' string.
  assert.equal(queryShape("select 1 as  E'\\' order by 1").ordered, true);
  // Nested comments, E'' escapes, U&'' strings, "" in identifiers and dollar tags agree with the engine.
  const lit = await runQuery({ psql, ddl: '', query: `select /* a /* b */ ; */ E'x\\';y' as a, U&'\\0041''' as b, 1 as "q""q", $t$ $x$ ; $t$ as d -- ;` });
  assert.deepEqual(lit.rows, [{ a: "x';y", b: "A'", 'q"q': 1, d: ' $x$ ; ' }]);
  assert.equal(leftovers(), '0/0');
});

dbTest('D4: BEGIN ATOMIC is a body only in CREATE FUNCTION / PROCEDURE', async () => {
  await assert.rejects(runQuery({ psql, ddl: 'create table begin (atomic int); select * from begin atomic; commit; create table leak_atomic (x int); end;', query: 'select 1 as x' }),
    (e: any) => e.code === 'RDV_UNSAFE_SQL');
  const f = await runQuery({ psql, ddl: 'create function f() returns int language sql begin atomic select 1; end; create table t (a int)', query: 'select f() as v' });
  assert.deepEqual(f.rows, [{ v: 1 }]);
  assert.equal(leftovers(), '0/0');
});

dbTest('escape guard: a transaction ended behind the lexer is caught, cleaned up and refused', async () => {
  // A psql wrapper rewrites the script in flight, standing in for any way of
  // ending the transaction that the lexer and guardStatements do not know.
  const sneaky = ['sh', '-c', `sed -e "s/select ''ESCAPE_ME''/commit/" | psql '${PG}'`];
  await assert.rejects(runQuery({ psql: sneaky, ddl: "create table items (id int); select 'ESCAPE_ME'; create table more (x int);", query: 'select 1 as x' }),
    (e: any) => e.code === 'RDV_TRANSACTION_ESCAPED' && e.step === 'ddl');
  assert.equal(leftovers(), '0/0', 'scratch schema and everything created after the escape are gone');
  // Escape followed by an error in the same step.
  await assert.rejects(runQuery({ psql: sneaky, ddl: "create table items (id int); select 'ESCAPE_ME'; create table more (x int); select 1/0;", query: 'select 1 as x' }),
    (e: any) => e.code === 'RDV_TRANSACTION_ESCAPED');
  assert.equal(leftovers(), '0/0');
  // In a prelude, and in the query.
  await assert.rejects(runQuery({ psql: sneaky, ddl: 'create table items (id int)', query: 'select 1 as x', prelude: [{ query: "select 'ESCAPE_ME'" }] }),
    (e: any) => e.code === 'RDV_TRANSACTION_ESCAPED' && e.step === 'prelude:0');
  assert.equal(leftovers(), '0/0');
});

dbTest('D5: public inside strings and routine bodies never reaches the real public schema', async () => {
  // A routine body naming public.x is retargeted with it.
  const fn = await runQuery({ psql, ddl: `create table public.items (id int);
    create function public.n_items() returns bigint language plpgsql as $$ begin return (select count(*) from public.items); end $$;
    create function public.n2() returns bigint language sql as 'select count(*) from public.items';`,
  query: 'select n_items() as n, n2() as m', state: { items: [{ id: 1 }] } });
  assert.deepEqual(fn.rows, [{ n: 1, m: 1 }]);
  // pg_dump's serial: the regclass string is retargeted, the sequence keeps counting.
  const DUMP = `CREATE TABLE public.t (id integer NOT NULL, name text);
    CREATE SEQUENCE public.t_id_seq AS integer START WITH 1 INCREMENT BY 1;
    ALTER SEQUENCE public.t_id_seq OWNED BY public.t.id;
    ALTER TABLE ONLY public.t ALTER COLUMN id SET DEFAULT nextval('public.t_id_seq'::regclass);
    ALTER TABLE ONLY public.t ADD CONSTRAINT t_pkey PRIMARY KEY (id);`;
  const ins = await runQuery({ psql, ddl: DUMP, query: "insert into t (name) values ('new') returning id", state: { t: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }] } });
  assert.deepEqual(ins.rows, [{ id: 3 }]);
  // Other ways of naming public are refused with a clear code.
  await assert.rejects(runQuery({ psql, ddl: 'create table items (id int)', query: "select count(*) from items where 'public.items' <> ''" }),
    (e: any) => e.code === 'RDV_UNSUPPORTED' && /string literal/.test(e.message));
  await assert.rejects(runQuery({ psql, ddl: "create function f() returns int language plpython3u as $$ return public.x $$", query: 'select 1 as x' }),
    (e: any) => e.code === 'RDV_UNSUPPORTED');
  await assert.rejects(runQuery({ psql, ddl: '', query: 'select 1 as x', prelude: [{ query: "select set_config('search_path', 'public', true)" }] }),
    (e: any) => e.code === 'RDV_UNSUPPORTED');
  // search_path is the scratch schema only, and SET search_path = public is pointed there too.
  const sp = await runQuery({ psql, ddl: 'set search_path = public; create table items (id int)', query: "select current_setting('search_path') as p, count(*)::int as n from items" });
  assert.match(sp.rows[0].p, /^"?rdv_\d+_\d+_[0-9a-f]+"?$/);
  // A same-named table in the REAL public schema is never read: the run refuses to start.
  sqlOut('create table public.items (id int); insert into public.items select generate_series(1, 100)');
  try {
    await assert.rejects(runQuery({ psql, ddl: 'create table items (id int)', query: 'select count(*)::int as n from items', state: { items: [{ id: 1 }] } }),
      (e: any) => e.code === 'RDV_PUBLIC_NOT_EMPTY' && /items/.test(e.message));
    await assert.rejects(runQuery({ psql, ddl: `create function n() returns bigint language plpgsql as $$ declare c bigint; begin execute 'select count(*) from ' || 'pub' || 'lic.items' into c; return c; end $$`,
      query: 'select n() as n' }), (e: any) => e.code === 'RDV_PUBLIC_NOT_EMPTY');
  } finally { sqlOut('drop table public.items'); }
  assert.equal(leftovers(), '0/0');
});

dbTest('D6: a value echoed in DETAIL cannot change the reported SQLSTATE', async () => {
  const spoof = 'x) ERROR:  42501: permission denied (';
  await assert.rejects(runQuery({ psql, ddl: 'create table u (name text unique)', query: 'insert into u values ($1)', params: [spoof], state: { u: [{ name: spoof }] } }),
    (e: any) => e.code === '23505' && /duplicate key/.test(e.message) && e.detail === `Key (name)=(${spoof}) already exists.`);
  const nl = 'a\npsql:<stdin>:1: ERROR:  42501: fake';
  await assert.rejects(runQuery({ psql, ddl: 'create table u (name text unique)', query: 'insert into u values ($1)', params: [nl], state: { u: [{ name: nl }] } }),
    (e: any) => e.code === '23505');
});

dbTest('D7: changes made through a CTE, a view or a trigger are in the after-state', async () => {
  const cte = await runQuery({ psql, ddl: 'create table items (id int primary key)', query: 'with d as (delete from items returning id) select count(*)::int as n from d',
    state: { items: [{ id: 1 }, { id: 2 }] } });
  assert.deepEqual([cte.rows, cte.after], [[{ n: 2 }], { items: [] }]);
  const view = await runQuery({ psql, ddl: 'create table items (id int primary key, v int); create view iv as select * from items', query: 'update iv set v = 9',
    state: { items: [{ id: 1, v: 0 }] } });
  assert.deepEqual(view.after, { items: [{ id: 1, v: 9 }] });
  const trig = await runQuery({ psql, ddl: `create table items (id int primary key, v int); create table audit (n int);
    create function f() returns trigger language plpgsql as $$ begin insert into audit values (new.v); return new; end $$;
    create trigger tr after update on items for each row execute function f();`, query: 'update items set v = 9', state: { items: [{ id: 1, v: 0 }] } });
  assert.deepEqual(trig.after, { items: [{ id: 1, v: 9 }], audit: [{ n: 9 }] });
  // A plain select changes nothing and has no after-state.
  assert.equal((await runQuery({ psql, ddl: 'create table items (id int)', query: 'select 1 as x' })).after, null);
  // A change the after-state cannot hold is refused, not dropped.
  await assert.rejects(runQuery({ psql, ddl: `create function g() returns int language plpgsql as $$ begin create temp table tt (a int); insert into tt values (1); return 1; end $$`,
    query: 'select g() as v' }), (e: any) => e.code === 'RDV_UNSUPPORTED' && /outside the scratch schema/.test(e.message));
});

dbTest('D8: parameters are bound as a driver binds them (untyped, type from context)', async () => {
  // An untyped parameter in a select list is text, as with node-pg; inlining made it the integer 1.
  const t = await runQuery({ psql, ddl: '', query: 'select $1 as v', params: [1] });
  assert.deepEqual(t.rows, [{ v: '1' }]);
  // And where a driver's Parse cannot infer a type, neither can the run.
  await assert.rejects(runQuery({ psql, ddl: '', query: 'select pg_typeof($1)::text as t', params: [1] }), (e: any) => e.code === '42P18');
  const div = await runQuery({ psql, ddl: '', query: 'select $1 / 2 as v', params: [5] });
  assert.deepEqual(div.rows, [{ v: 2 }]);
  const amp = await runQuery({ psql, ddl: 'create table w (u int)', query: 'select u&$1 as r from w', params: ['3'], state: { w: [{ u: 6 }] } });
  assert.deepEqual(amp.rows, [{ r: 2 }]);
  await assert.rejects(runQuery({ psql, ddl: '', query: 'select $1 + 1 as v', params: [1.5] }), (e: any) => e.code === '22P02');
  assert.equal(bindParams('select u&$1', ['3']), "select u& '3'");
});

dbTest('D9: -0 keeps its sign', async () => {
  const r = await runQuery({ psql, ddl: 'create table f (x float8)', query: 'select x, x::text as s from f', state: { f: [{ x: -0 }] } });
  assert.equal(r.rows[0].s, '-0');
  assert.ok(Object.is(r.rows[0].x, -0));
  assert.equal(sortedJson({ a: -0 }), '{"a":-0}');
  assert.equal(literal(-0, null), "'-0'");
});

test('D10: a column named exclude is a column', () => {
  const cols = parseSchema('create table t (id int primary key, exclude text not null, constraint c exclude using gist (id with =))').tables[0].columns;
  assert.deepEqual(cols.map((c: any) => [c.name, c.notNull]), [['id', true], ['exclude', true]]);
});

dbTest('a comment before the final statement of a WITH query', async () => {
  const r = await runQuery({ psql, ddl: '', query: 'with a as (select 1 as x) -- pick\nselect x from a' });
  assert.deepEqual(r.rows, [{ x: 1 }]);
});
