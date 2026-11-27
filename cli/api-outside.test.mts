// Tests for the OpenAPI reply enumerator (cli/outside/api.mjs).
// Run: npx tsx --test cli/api-outside.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSpec, readYaml, operationOf, enumerateReplies, checkReal, fingerprint, describe } from './outside/api.mjs';

// ── a realistic OpenAPI 3.0 document, in YAML ──
const SHOP_30 = `---
# A small shop: users and orders.
openapi: 3.0.3
info:
  title: Shop API
  version: '1.2'
  description: |
    Users and orders.
    Second line: with a colon.
paths:
  /users/{id}:
    parameters:
      - name: id
        in: path
        required: true
        schema: { type: string, format: uuid }
    get:
      operationId: getUser
      summary: Fetch one user
      responses:
        200:
          description: The user
          headers:
            X-Rate-Remaining:
              schema: { type: integer, minimum: 0 }
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
        '404':
          description: No such user
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Error' }
        default:
          $ref: '#/components/responses/Problem'
    delete:
      operationId: deleteUser
      responses:
        '204':
          description: Gone
  /orders:
    get:
      operationId: listOrders
      parameters:
        - $ref: '#/components/parameters/Limit'
      responses:
        '200':
          description: A page of orders
          content:
            application/json:
              schema:
                type: object
                required: [items, total]
                properties:
                  items:
                    type: array
                    items: { $ref: '#/components/schemas/Order' }
                  total: { type: integer, minimum: 0 }
                  next: { type: string, nullable: true }   # a cursor, absent on the last page
        4XX:
          description: Bad request
          content:
            text/plain:
              schema: { type: string, example: bad request }
components:
  parameters:
    Limit:
      name: limit
      in: query
      schema: { type: integer, maximum: 100 }
  schemas:
    User:
      type: object
      required: [id, name, status]
      additionalProperties: false
      properties:
        id: { type: string, format: uuid }
        name: { type: string, minLength: 1, example: Ada }
        nickname: { type: string, nullable: true }
        email: { type: string, format: email }
        status:
          type: string
          enum: [active, suspended, closed]
        password: { type: string, writeOnly: true }
        address:
          type: object
          nullable: true
          required: [city]
          properties:
            city: { type: string, example: Oslo }
            zip: { type: string, pattern: '^[0-9]{5}$' }
        tags:
          type: array
          items: { type: string, example: vip }
        created: { type: string, format: date-time }
    Order:
      type: object
      required: [id, total, payment]
      properties:
        id: { type: integer, format: int64, example: 1001 }
        total: { type: number, minimum: 0 }
        currency: { type: string, enum: [USD, EUR], default: EUR }
        payment:
          oneOf:
            - $ref: '#/components/schemas/Card'
            - $ref: '#/components/schemas/Invoice'
          discriminator:
            propertyName: kind
            mapping:
              card: '#/components/schemas/Card'
              invoice: '#/components/schemas/Invoice'
        lines:
          type: array
          items:
            type: object
            required: [sku, qty]
            properties:
              sku: { type: string }
              qty: { type: integer, minimum: 1 }
    Card:
      type: object
      required: [kind, last4]
      properties:
        kind: { type: string }
        last4: { type: string, pattern: '^\\d{4}$' }
    Invoice:
      type: object
      required: [kind, due]
      properties:
        kind: { type: string }
        due: { type: string, format: date }
    Error:
      type: object
      required: [code, message]
      properties:
        code: { type: integer }
        message: { type: string }
  responses:
    Problem:
      description: Something went wrong
      content:
        application/json:
          schema: { $ref: '#/components/schemas/Error' }
`;

// ── the same idea as OpenAPI 3.1, in JSON, with type arrays, const, examples arrays, anyOf, a recursive tree ──
const SHOP_31 = {
  openapi: '3.1.0',
  info: { title: 'Shop', version: '2' },
  paths: {
    '/users/{id}': {
      get: {
        operationId: 'getUser',
        responses: {
          '200': { description: 'ok', content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } } },
          '404': { description: 'missing', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } } },
        },
      },
    },
    '/categories': {
      get: {
        operationId: 'listCategories',
        responses: { '200': { description: 'tree', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Category' } } } } } },
      },
    },
    '/search': {
      head: { operationId: 'probe', responses: { '200': { description: 'yes', content: { 'application/json': { schema: { type: 'object' } } } } } },
      post: {
        operationId: 'search',
        responses: {
          '2XX': {
            description: 'hits',
            content: { 'application/json': { schema: {
              type: 'object', required: ['hits'],
              properties: {
                hits: { type: 'array', minItems: 0, maxItems: 50, items: { anyOf: [{ type: 'string', examples: ['sku-1'] }, { type: 'integer', exclusiveMinimum: 0 }] } },
                score: { type: ['number', 'null'], exclusiveMinimum: 0, maximum: 1 },
                meta: { type: 'object', additionalProperties: { type: 'string', const: 'x' } },
              },
            } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      User: {
        type: 'object', required: ['id', 'name', 'role'], additionalProperties: false,
        properties: {
          id: { type: 'integer', minimum: 1 },
          name: { type: 'string' },
          nickname: { type: ['string', 'null'] },
          role: { const: 'member' },
          plan: { enum: ['free', 'pro', 'team', null] },
          manager: { oneOf: [{ $ref: '#/components/schemas/Ref' }, { type: 'null' }] },
          scores: { type: 'array', items: { type: 'number' } },
        },
      },
      Ref: { type: 'object', required: ['id'], properties: { id: { type: 'integer' }, name: { type: 'string', description: 'shown' } } },
      Problem: { type: 'object', required: ['title', 'status'], properties: { title: { type: 'string' }, status: { type: 'integer' } } },
      Category: {
        type: 'object', required: ['name', 'children'],
        properties: {
          name: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/components/schemas/Category' } },
          parent: { $ref: '#/components/schemas/Category' },
        },
      },
    },
  },
};

const s30 = () => readSpec(SHOP_30, 'shop.yaml');
const s31 = () => readSpec(JSON.stringify(SHOP_31, null, 2), 'shop.json');
const allOps = (spec: any) => Object.values(spec.paths).flatMap((item: any) => Object.keys(item).filter((m) => m !== 'parameters').map((m) => `${m.toUpperCase()} ${Object.keys(spec.paths).find((p) => spec.paths[p] === item)}`));

// ─────────────────────────────── YAML ───────────────────────────────

test('YAML: quoted and numeric keys, comments after values, a colon inside quotes', () => {
  const v = readYaml(`
"quoted key": 1
'single: colon': two   # a comment
200: ok
'404': "not: found"
url: http://example.com/a#frag
plain: some text # trailing comment
empty:
flag: true
nothing: ~
float: 1.5
version: 3.0.3
list:
- a
- 'b # not a comment'
`);
  assert.deepEqual(v, { 'quoted key': 1, 'single: colon': 'two', '200': 'ok', '404': 'not: found', url: 'http://example.com/a#frag', plain: 'some text', empty: null, flag: true, nothing: null, float: 1.5, version: '3.0.3', list: ['a', 'b # not a comment'] });
});

test('YAML: block scalars with chomping, folded text, multi-line plain scalars', () => {
  const v = readYaml(`
lit: |
  line one
    indented
  line three

keep: |+
  kept

strip: |-
  stripped
folded: >
  one
  two

  three
    more
  four
foldstrip: >-
  a
  b
multi: this is
  one long
  value
after: 1
`);
  assert.equal(v.lit, 'line one\n  indented\nline three\n');
  assert.equal(v.keep, 'kept\n\n');
  assert.equal(v.strip, 'stripped');
  assert.equal(v.folded, 'one two\nthree\n  more\nfour\n');
  assert.equal(v.foldstrip, 'a b');
  assert.equal(v.multi, 'this is one long value');
  assert.equal(v.after, 1);
});

test('YAML: flow collections, nested and over several lines, and double-quoted escapes', () => {
  const v = readYaml(`
a: [1, two, "th,ree", { x: 1, 'y z': [true, null] }]
b: {k: v, n: -2.5e1}
c: [
  one,   # a comment inside
  two
]
d: "tab\\there \\u00e9 \\"q\\" \\\\"
e: 'it''s'
f: "folded
  across lines"
g: []
h: {}
`);
  assert.deepEqual(v.a, [1, 'two', 'th,ree', { x: 1, 'y z': [true, null] }]);
  assert.deepEqual(v.b, { k: 'v', n: -25 });
  assert.deepEqual(v.c, ['one', 'two']);
  assert.equal(v.d, 'tab\there é "q" \\');
  assert.equal(v.e, "it's");
  assert.equal(v.f, 'folded across lines');
  assert.deepEqual(v.g, []);
  assert.deepEqual(v.h, {});
});

test('YAML: lists of mappings, nested lists, a list at its key\'s column', () => {
  const v = readYaml(`
params:
  - name: id
    in: path
    tags:
    - x
    - y
  - name: q
  -
    name: third
  - - nested
    - list
top:
- 1
- 2
`);
  assert.deepEqual(v, { params: [{ name: 'id', in: 'path', tags: ['x', 'y'] }, { name: 'q' }, { name: 'third' }, ['nested', 'list']], top: [1, 2] });
});

test('YAML: refuses what it does not support, naming the line', () => {
  assert.throws(() => readYaml('a: 1\nb: &anchor 2\n'), /line 2: anchors/);
  assert.throws(() => readYaml('a: 1\nb: *alias\n'), /line 2: anchors/);
  assert.throws(() => readYaml('a: !!str 1\n'), /line 1: anchors .* tags/);
  assert.throws(() => readYaml('a: 1\n---\nb: 2\n'), /line 2: a second document/);
  assert.throws(() => readYaml('a:\n\tb: 1\n'), /line 2: a tab/);
  assert.throws(() => readYaml('a: 1\na: 2\n'), /line 2: the key "a" appears twice/);
  assert.throws(() => readYaml('a: b: c\n'), /line 1: a colon/);
  assert.throws(() => readYaml('? complex\n: v\n'), /line 1: complex keys/);
  assert.throws(() => readYaml('a: [1, 2\n'), /line 1: this \[ is never closed/);
  assert.throws(() => readYaml('a: "open\n'), /line 1: a quoted value is never closed/);
  assert.throws(() => readYaml('%YAML 1.2\n---\na: 1\n'), /line 1: YAML directives/);
  assert.throws(() => readYaml('a:\n  b: 1\n c: 2\n'), /line 3/);
  assert.throws(() => readYaml('a: "x\\q"\n'), /line 1: unknown escape/);
});

test('readSpec: JSON or YAML; Swagger 2.0 and other versions are refused in plain words', () => {
  assert.equal(s30().openapi, '3.0.3');
  assert.equal(s31().openapi, '3.1.0');
  assert.throws(() => readSpec('swagger: "2.0"\ninfo: {title: x}\npaths: {}\n', 'old.yaml'), /old\.yaml: this is a Swagger 2\.0 document\. Only OpenAPI 3\.0 and 3\.1 are read; convert it/);
  assert.throws(() => readSpec('{"swagger": "2.0", "paths": {}}'), /Swagger 2\.0/);
  assert.throws(() => readSpec('openapi: 4.0.0\npaths: {}\n'), /OpenAPI 4\.0\.0 is not supported/);
  assert.throws(() => readSpec('info: {}\n'), /no "openapi:" version/);
});

// ─────────────────────────────── operations ───────────────────────────────

test('operationOf: by operationId and by "METHOD /path"; refs resolved; path parameters merged in', () => {
  const spec = s30();
  const byId = operationOf(spec, 'getUser');
  const byPath = operationOf(spec, 'get /users/{id}');
  assert.deepEqual(byId, byPath);
  assert.equal(byId.method, 'GET'); assert.equal(byId.path, '/users/{id}'); assert.equal(byId.id, 'getUser');
  assert.equal(byId.parameters[0].name, 'id');
  assert.equal(byId.responses['200'].content['application/json'].schema.properties.status.enum[1], 'suspended');
  assert.equal(byId.responses.default.content['application/json'].schema.required[0], 'code');   // response $ref
  assert.equal(operationOf(spec, 'listOrders').parameters[0].name, 'limit');                     // parameter $ref
  assert.equal(operationOf(spec, 'DELETE /users/{id}').id, 'deleteUser');
  assert.throws(() => operationOf(spec, 'nope'), /no operation "nope"; it has: getUser \(GET \/users\/\{id\}\), deleteUser .*listOrders/);
});

test('a recursive schema does not hang: resolution stops at the second visit, enumeration and checking finish', () => {
  const spec = s31();
  const op = operationOf(spec, 'listCategories');
  assert.equal(op.responses['200'].content['application/json'].schema.items.properties.children.items.$ref, '#/components/schemas/Category');
  const replies = enumerateReplies(spec, 'listCategories', { strict: true });
  const full = replies[0];
  assert.deepEqual(full.reply.json, [{ name: 'example', children: [] }, { name: 'example', children: [] }]);
  assert.match(full.why, /^200, every documented field present, except \[0\]\.parent \(it refers back to itself\)$/);
  const deep = [{ name: 'a', children: [{ name: 'b', children: [{ name: 'c', children: [], parent: { name: 'x', children: [] } }] }] }];
  assert.deepEqual(checkReal(spec, 'listCategories', { status: 200, json: deep }), []);
  const bad = [{ name: 'a', children: [{ name: 'b', children: [{ name: 7, children: [] }] }] }];
  assert.deepEqual(checkReal(spec, 'listCategories', { status: 200, json: bad }).map((p) => p.path), ['body[0].children[0].children[0].name']);
});

// ─────────────────────────────── enumerating ───────────────────────────────

test('every documented reply the enumerator makes passes checkReal, for every operation of both documents', () => {
  for (const spec of [s30(), s31()]) {
    for (const which of allOps(spec)) {
      const replies = enumerateReplies(spec, which, { cap: 1000, strict: true });
      assert.ok(replies.length >= 3, which);
      for (const { reply, why, documented } of replies) {
        if (!documented) continue;
        assert.deepEqual(checkReal(spec, which, reply), [], `${which}: ${why}`);
      }
    }
  }
});

test('getUser (3.0): the full body, optional fields missing, nullable nulls, enum values, lists, empty string', () => {
  const replies = enumerateReplies(s30(), 'getUser', { cap: 1000, strict: true });
  const whys = replies.map((r) => r.why);
  const full = replies[0];
  assert.equal(full.why, '200, every documented field present');
  assert.deepEqual(full.reply.headers, { 'x-rate-remaining': '0', 'content-type': 'application/json' });
  assert.deepEqual(full.reply.json, {
    id: '3fa85f64-5717-4562-b3fc-2c963f66afa6', name: 'Ada', nickname: 'example', email: 'user@example.com', status: 'active',
    address: { city: 'Oslo', zip: '00000' }, tags: ['vip', 'vip'], created: '2024-01-15T09:30:00Z',
  });
  assert.ok(!('password' in full.reply.json), 'writeOnly fields never come back');
  for (const w of ['200, optional field nickname missing', '200, nickname is null', '200, nickname is the empty string',
    '200, optional field email missing', '200, status is "suspended"', '200, status is "closed"', '200, address is null',
    '200, optional field address.zip missing', '200, tags is an empty list', '200, tags has one item',
    '404, every documented field present', "500 (the document's default response), every documented field present"]) assert.ok(whys.includes(w), w);
  assert.ok(!whys.some((w) => /optional field (id|name|status) missing/.test(w)), 'required fields are never dropped');
  assert.ok(!whys.some((w) => /address\.city missing/.test(w)));
  // default became 500, so the extras carry 429 and the network failure only
  const extras = replies.filter((r) => !r.documented);
  assert.deepEqual(extras.map((r) => r.reply), [{ status: 429, headers: { 'retry-after': '1' } }, { throws: { code: 'ECONNRESET', message: 'socket hang up' } }]);
  // statuses ascending, 2xx first
  const codes = replies.filter((r) => r.documented).map((r) => r.reply.status);
  assert.deepEqual(codes, [...codes].sort((a, b) => a - b));
});

test('listOrders (3.0): oneOf alternatives follow the discriminator, a 4XX range, and the three extras', () => {
  const replies = enumerateReplies(s30(), 'listOrders', { cap: 1000, strict: true });
  const full = replies[0].reply.json;
  assert.deepEqual(full.items[0].payment, { kind: 'card', last4: '0000' });
  assert.equal(full.items.length, 2);
  assert.equal(full.items[0].currency, 'EUR');   // default before the first enum value
  const inv = replies.find((r) => r.why === '200, items[0].payment is alternative 2 (Invoice)');
  assert.deepEqual(inv?.reply.json.items[0].payment, { kind: 'invoice', due: '2024-01-15' });
  assert.ok(replies.some((r) => r.why === '200, items[0].currency is "USD"'));
  assert.ok(replies.some((r) => r.why === '200, next is null'));
  assert.ok(replies.some((r) => r.why === '200, items[0].lines[0].sku is the empty string'));
  const bad = replies.find((r) => r.reply.status === 400);
  assert.deepEqual(bad, { reply: { status: 400, headers: { 'content-type': 'text/plain' }, text: 'bad request' }, why: '400 (from 4XX) as documented, a text/plain body', documented: true });
  assert.deepEqual(replies.filter((r) => !r.documented).map((r) => r.why), ['500 with a small error body: not in the document', '429 too many requests, retry after 1 second: not in the document', 'the network fails: not in the document']);
});

test('deleteUser: a 204 has no body; a HEAD operation has no body', () => {
  const del = enumerateReplies(s30(), 'deleteUser');
  assert.deepEqual(del[0], { reply: { status: 204, headers: {} }, why: '204 as documented, no body', documented: true });
  assert.equal(del.length, 4);
  assert.deepEqual(enumerateReplies(s31(), 'probe')[0].reply, { status: 200, headers: {} });
});

test('3.1: type arrays, const, enum with null, oneOf with a null branch, a 2XX range, anyOf alternatives', () => {
  const spec = s31();
  const user = enumerateReplies(spec, 'getUser', { cap: 1000, strict: true });
  const whys = user.map((r) => r.why);
  assert.deepEqual(user[0].reply.json, { id: 1, name: 'example', nickname: 'example', role: 'member', plan: 'free', manager: { id: 1, name: 'example' }, scores: [1.5, 1.5] });
  for (const w of ['200, nickname is null', '200, plan is null', '200, plan is "team"', '200, manager is null', '200, optional field manager.name missing', '200, scores is an empty list', '200, name is the empty string'])
    assert.ok(whys.includes(w), w);
  assert.equal(user.find((r) => r.reply.status === 404)?.reply.headers['content-type'], 'application/problem+json');
  const search = enumerateReplies(spec, 'search', { cap: 1000, strict: true });
  assert.equal(search[0].reply.status, 200);
  assert.equal(search[0].why, '200 (from 2XX), every documented field present');
  assert.deepEqual(search[0].reply.json, { hits: ['sku-1', 'sku-1'], score: 0.5, meta: { key: 'x' } });
  assert.ok(search.some((r) => r.why === '200 (from 2XX), hits[0] is alternative 2' && r.reply.json.hits[0] === 1));
});

test('deterministic: the same document gives the same list in the same order', () => {
  assert.deepEqual(enumerateReplies(s30(), 'listOrders'), enumerateReplies(readSpec(SHOP_30), 'listOrders'));
  assert.deepEqual(enumerateReplies(s31(), 'getUser'), enumerateReplies(s31(), 'getUser'));
});

test('cap: every status keeps its full body, the extras are never dropped, the largest status gives way first', () => {
  const spec = s30();
  const all = enumerateReplies(spec, 'getUser', { cap: 1000 });
  for (const cap of [40, 12, 6, 2]) {
    const some = enumerateReplies(spec, 'getUser', { cap });
    const statuses = (rs: any[]) => [...new Set(rs.filter((r) => r.documented).map((r) => r.reply.status))];
    assert.deepEqual(statuses(some), statuses(all));
    assert.equal(some.filter((r) => !r.documented).length, 2);
    assert.ok(some.length <= Math.max(cap, statuses(all).length + 2), `cap ${cap}: ${some.length}`);
    for (const st of statuses(all)) assert.deepEqual(some.find((r) => r.reply.status === st), all.find((r) => r.reply.status === st));
    // what is kept keeps the full list's order (with no booleans here, it is a prefix)
    for (const st of statuses(all)) {
      const a = all.filter((r) => r.reply.status === st), b = some.filter((r) => r.reply.status === st);
      assert.deepEqual(b, a.slice(0, b.length));
    }
  }
  const twelve = enumerateReplies(spec, 'getUser', { cap: 12 });
  assert.equal(twelve.length, 12);
  assert.deepEqual(twelve.map((r) => r.reply.status ?? 'net').slice(-6), [404, 404, 500, 500, 429, 'net']);
});

// ─────────────────────────────── checking real responses ───────────────────────────────

const goodUser = { id: '3fa85f64-5717-4562-b3fc-2c963f66afa6', name: 'Ada', status: 'active' };

test('checkReal: a response that really fits raises nothing', () => {
  const spec = s30();
  assert.deepEqual(checkReal(spec, 'getUser', { status: 200, json: goodUser }), []);
  assert.deepEqual(checkReal(spec, 'getUser', { status: 200, json: { ...goodUser, nickname: null, address: null, tags: [] } }), []);
  assert.deepEqual(checkReal(spec, 'getUser', { status: 503, json: { code: 1, message: 'down' } }), []);           // default covers it
  assert.deepEqual(checkReal(spec, 'getUser', { status: 200, text: JSON.stringify(goodUser) }), []);              // JSON as text
  assert.deepEqual(checkReal(spec, 'listOrders', { status: 422, text: 'nope' }), []);                             // 4XX range
  assert.deepEqual(checkReal(spec, 'listOrders', { status: 200, json: { items: [{ id: 1, total: 3, payment: { kind: 'invoice', due: '2024-02-01' } }], total: 1, extra: 'fine' } }), []);
  assert.deepEqual(checkReal(spec, 'listOrders', { status: 200, json: { items: [{ id: 1, total: 3.25, payment: { kind: 'card', last4: '4242' } }], total: 1 } }), []);
  assert.deepEqual(checkReal(spec, 'deleteUser', { status: 204 }), []);
  assert.deepEqual(checkReal(spec, 'getUser', { throws: { code: 'ECONNRESET' } }), []);
  const s = s31();
  assert.deepEqual(checkReal(s, 'getUser', { status: 200, json: { id: 3, name: 'x', role: 'member', nickname: null, plan: null, manager: null, scores: [1, 2.5] } }), []);
  assert.deepEqual(checkReal(s, 'search', { status: 201, json: { hits: ['a', 7], score: null, meta: { a: 'x' } } }), []);
});

test('checkReal: each kind of problem is caught with the right path', () => {
  const spec = s30();
  const one = (which: string, real: any) => checkReal(spec, which, real);
  assert.deepEqual(one('deleteUser', { status: 200 }), [{ path: 'status', problem: '200 is not in the document, which lists 204' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { id: goodUser.id, status: 'active' } }), [{ path: 'body.name', problem: 'is missing, but the document says it is required' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { ...goodUser, tags: 'vip' } }), [{ path: 'body.tags', problem: 'is a string, but the document says array' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { ...goodUser, email: null } }), [{ path: 'body.email', problem: 'is null, but the document does not allow null here' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { ...goodUser, status: 'banned' } }), [{ path: 'body.status', problem: '"banned" is not one of the documented values ("active", "suspended", "closed")' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { ...goodUser, age: 3 } }), [{ path: 'body.age', problem: 'is not declared in the document, which allows no other properties (additionalProperties: false)' }]);
  assert.deepEqual(one('getUser', { status: 200, json: { ...goodUser, tags: ['a', 'b', 4] } }), [{ path: 'body.tags[2]', problem: 'is a number, but the document says string' }]);
  const order = (o: any) => one('listOrders', { status: 200, json: { items: [{ id: 1, total: 1, payment: { kind: 'card', last4: '1234' } }, o, { id: 3, total: 1, payment: { kind: 'card', last4: '1234' } }], total: 3 } });
  assert.deepEqual(order({ id: 2, total: '9.99', payment: { kind: 'card', last4: '1234' } }), [{ path: 'body.items[1].total', problem: 'is a string, but the document says number' }]);
  assert.deepEqual(order({ id: 2.5, total: 1, payment: { kind: 'card', last4: '1234' } }), [{ path: 'body.items[1].id', problem: 'is a number with a fraction, but the document says integer' }]);
  assert.deepEqual(order({ id: 2, total: 1, payment: { kind: 'card', last4: '12' } }), [{ path: 'body.items[1].payment.last4', problem: '"12" does not match the documented pattern ^\\d{4}$' }]);
  assert.deepEqual(order({ id: 2, total: 1, payment: { kind: 'cash' } }), [{ path: 'body.items[1].payment.kind', problem: '"cash" does not name any of the alternatives (alternative 1 (Card), alternative 2 (Invoice))' }]);
  assert.deepEqual(order({ id: 2, total: 1, payment: { kind: 'invoice', last4: '1234' } }), [{ path: 'body.items[1].payment.due', problem: 'is missing, but the document says it is required' }]);
  assert.deepEqual(order({ id: 2, total: -1, payment: { kind: 'card', last4: '1234' } }), [{ path: 'body.items[1].total', problem: 'is -1, below the documented minimum 0' }]);
  assert.deepEqual(one('getUser', { status: 404 }), [{ path: 'body', problem: 'is missing, but the document says this status sends application/json' }]);
  assert.deepEqual(one('deleteUser', { status: 204, json: {} }), [{ path: 'body', problem: 'came back, but the document says this status has no body' }]);
  assert.deepEqual(one('getUser', { status: 200, text: '<html>' }), [{ path: 'body', problem: 'is not JSON, but the document says application/json' }]);
  assert.deepEqual(one('getUser', { status: 200, json: [goodUser] }), [{ path: 'body', problem: 'is a list, but the document says object' }]);
});

test('checkReal: oneOf needs exactly one branch, anyOf at least one; 3.1 type arrays and const', () => {
  const doc = (schema: any) => readSpec(JSON.stringify({ openapi: '3.1.0', info: {}, paths: { '/x': { get: { operationId: 'x', responses: { 200: { description: '', content: { 'application/json': { schema } } } } } } } }));
  const one = doc({ oneOf: [{ type: 'number' }, { type: 'integer' }] });
  assert.deepEqual(checkReal(one, 'x', { status: 200, json: 1.5 }), []);
  assert.deepEqual(checkReal(one, 'x', { status: 200, json: 2 }), [{ path: 'body', problem: 'fits more than one of the oneOf alternatives, but oneOf needs exactly one' }]);
  assert.match(checkReal(one, 'x', { status: 200, json: 'a' })[0].problem, /^fits none of the 2 oneOf alternatives \(closest is alternative 1: body is a string/);
  const any = doc({ anyOf: [{ type: 'number' }, { type: 'integer' }] });
  assert.deepEqual(checkReal(any, 'x', { status: 200, json: 2 }), []);
  const arr = doc({ type: ['integer', 'string'] });
  assert.deepEqual(checkReal(arr, 'x', { status: 200, json: 'a' }), []);
  assert.deepEqual(checkReal(arr, 'x', { status: 200, json: null }), [{ path: 'body', problem: 'is null, but the document does not allow null here' }]);
  assert.deepEqual(checkReal(doc({ const: 'v1' }), 'x', { status: 200, json: 'v2' }), [{ path: 'body', problem: '"v2" is not the one documented value "v1"' }]);
  // allOf: every branch holds on its own, as JSON Schema reads it. additionalProperties: false in one branch
  // rules out the other branch's fields; unevaluatedProperties: false beside the allOf is how 3.1 says "only these".
  const half = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
  const all = doc({ allOf: [half, { type: 'object', required: ['b'], additionalProperties: false, properties: { b: { type: 'integer' } } }] });
  assert.deepEqual(checkReal(all, 'x', { status: 200, json: { a: 'x', b: 1 } }), [{ path: 'body.a', problem: 'is not declared in the document, which allows no other properties (additionalProperties: false)' }]);
  assert.deepEqual(checkReal(all, 'x', { status: 200, json: { a: 'x' } }).map((p) => p.path), ['body.b', 'body.a']);
  assert.ok(!enumerateReplies(all, 'x').some((r) => r.documented && r.reply.status === 200), 'no body fits both branches, so none is documented');
  assert.throws(() => enumerateReplies(all, 'x', { strict: true }), /does not fit the document/);
  const only = doc({ allOf: [half, { type: 'object', required: ['b'], properties: { b: { type: 'integer' } } }], unevaluatedProperties: false });
  assert.deepEqual(checkReal(only, 'x', { status: 200, json: { a: 'x', b: 1 } }), []);
  assert.deepEqual(checkReal(only, 'x', { status: 200, json: { a: 'x', b: 1, c: 2 } }), [{ path: 'body.c', problem: 'is not declared in the document, which allows no other properties (unevaluatedProperties: false)' }]);
  assert.deepEqual(enumerateReplies(only, 'x', { strict: true })[0].reply.json, { a: 'example', b: 1 });
});

// ─────────────────────────────── fingerprint and describe ───────────────────────────────

test('fingerprint: prose and other operations do not change it; a schema change does', () => {
  const base = fingerprint(s30(), 'getUser');
  assert.match(base, /^[0-9a-f]{64}$/);
  const prose = SHOP_30.replace('description: The user', 'description: The user, freshly fetched').replace('summary: Fetch one user', 'summary: Get a user')
    .replace("description: Something went wrong", 'description: It broke');
  assert.equal(fingerprint(readSpec(prose), 'getUser'), base);
  const other = SHOP_30.replace('total: { type: integer, minimum: 0 }', 'total: { type: integer, minimum: 1 }');
  assert.equal(fingerprint(readSpec(other), 'getUser'), base);
  assert.notEqual(fingerprint(readSpec(other), 'listOrders'), fingerprint(s30(), 'listOrders'));
  const schema = SHOP_30.replace('enum: [active, suspended, closed]', 'enum: [active, suspended]');
  assert.notEqual(fingerprint(readSpec(schema), 'getUser'), base);
  const nullable = SHOP_30.replace('email: { type: string, format: email }', 'email: { type: string, format: email, nullable: true }');
  assert.notEqual(fingerprint(readSpec(nullable), 'getUser'), base);
  // a property that happens to be NAMED description is schema, not prose
  const named = (d: any) => fingerprint(readSpec(JSON.stringify({ openapi: '3.0.0', info: {}, paths: { '/x': { get: { operationId: 'x', responses: { 200: { description: '', content: { 'application/json': { schema: { type: 'object', properties: d } } } } } } } } })), 'x');
  assert.notEqual(named({ description: { type: 'string' } }), named({ description: { type: 'integer' } }));
});

test('describe: method, path, one line per status with its count', () => {
  const text = describe(s30(), 'getUser');
  const n = enumerateReplies(s30(), 'getUser').filter((r) => r.reply.status === 200).length;
  assert.equal(text.split('\n')[0], 'GET /users/{id}  (getUser)');
  assert.ok(text.includes(`  200  ${n} replies`));
  assert.ok(text.includes("  500  2 replies (the document's default response)"));
  assert.ok(text.includes('  not in the document: 429, network failure'));
  assert.equal(describe(s30(), 'deleteUser').split('\n')[1], '  204  1 reply');
});

test('booleans: false in the full body unless an example or default says otherwise; each flipped once, at any depth; kept longest under the cap', () => {
  const spec = readSpec(`openapi: 3.0.3
info: {title: t, version: '1'}
paths:
  /accounts/{id}:
    get:
      operationId: getAccount
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema:
                type: object
                required: [suspended, owner]
                properties:
                  suspended: { type: boolean }
                  verified: { type: boolean, default: true }
                  beta: { type: boolean, example: true, nullable: true }
                  locked: { type: boolean, enum: [false] }
                  note: { type: string }
                  kind: { type: string, enum: [a, b, c, d, e] }
                  owner:
                    type: object
                    properties:
                      admin: { type: boolean }
                      flags:
                        type: array
                        items: { type: boolean }
`);
  const all = enumerateReplies(spec, 'getAccount', { cap: 1000, strict: true });
  assert.deepEqual(all[0].reply.json, { suspended: false, verified: true, beta: true, locked: false, note: 'example', kind: 'a', owner: { admin: false, flags: [false, false] } });
  const flips = all.filter((r) => /^200, [\w.[\]]+ (true|false)$/.test(r.why));
  assert.deepEqual(flips.map((r) => r.why), ['200, suspended true', '200, verified false', '200, beta false', '200, owner.admin true', '200, owner.flags[0] true']);
  assert.deepEqual(flips[0].reply.json, { ...all[0].reply.json, suspended: true });
  assert.equal(flips[4].reply.json.owner.flags[1], false, 'one change at a time');
  for (const r of all) if (r.documented) assert.deepEqual(checkReal(spec, 'getAccount', r.reply), [], r.why);
  // under the cap, flips keep up to half of a status's variant slots (shallowest first), and any slots the
  // other variants cannot fill; the other half goes to the shallowest other variants
  const roomy = enumerateReplies(spec, 'getAccount', { cap: 14 }).map((r) => r.why);   // 10 variant slots
  for (const f of flips) assert.ok(roomy.includes(f.why), f.why);
  const tight = enumerateReplies(spec, 'getAccount', { cap: 10 });                    // 6 variant slots
  assert.equal(tight.length, 10);
  const whys = tight.map((r) => r.why);
  assert.equal(whys[0], '200, every documented field present');
  assert.deepEqual(whys.filter((w) => flips.some((f) => f.why === w)), ['200, suspended true', '200, verified false', '200, beta false']);
  assert.equal(whys.filter((w) => w.startsWith('200, ') && !flips.some((f) => f.why === w)).length, 4);   // the full body and 3 others
  assert.deepEqual(enumerateReplies(spec, 'getAccount', { cap: 10 }), tight);
  const tighter = enumerateReplies(spec, 'getAccount', { cap: 5 }).map((r) => r.why);                  // 1 variant slot: the flip wins it
  assert.deepEqual(tighter, ['200, every documented field present', '200, suspended true', ...tight.slice(-3).map((r) => r.why)]);
});

// ─────────────────────────────── bounds: big, mutually recursive documents ───────────────────────────────

test('YAML: block scalars with an explicit indentation number, chomping either side of it', () => {
  const v = readYaml(`
a: |2-

    starts more indented
  then less
b: |-2
    x
c: >1
  folded
  kept
list:
  - |2
     item
d: 1
`);
  assert.equal(v.a, '\n  starts more indented\nthen less');
  assert.equal(v.b, '  x');
  assert.equal(v.c, ' folded\n kept\n');
  assert.deepEqual(v.list, [' item\n']);
  assert.equal(v.d, 1);
  assert.equal(readYaml('|1\n x\n'), ' x\n');   // the top level sits at column -1, so |1 means column 0
  assert.throws(() => readYaml('a: |2+-\n  x\n'), /line 1: cannot read the block scalar header/);
});

// Eight schemas that all refer to each other through optional fields (a full expansion is 12^8 values), each
// with a wide anyOf of small objects and an "expandable" field that is either an id or another schema.
function meshDoc() {
  const N = 8, schemas: any = {};
  for (let i = 0; i < N; i++) {
    const props: any = { id: { type: 'string' }, live: { type: 'boolean' } };
    for (let k = 1; k <= 12; k++) props[`p${k}`] = { $ref: `#/components/schemas/S${(i + k) % N}` };
    props.owner = { anyOf: [{ type: 'string', maxLength: 50 }, { $ref: `#/components/schemas/S${(i + 1) % N}` }] };
    props.kind = { anyOf: Array.from({ length: 30 }, (_, j) => ({ type: 'object', required: ['k'], properties: { k: { type: 'integer', enum: [j] }, note: { type: 'string' }, extra: { $ref: `#/components/schemas/S${(i + j) % N}` } } })) };
    schemas[`S${i}`] = { type: 'object', required: ['id', 'live'], properties: props };
  }
  // and a list whose required fields alone grow without end: R0 needs two R1s, R1 two R2s ... to R30
  for (let i = 0; i < 30; i++) schemas[`R${i}`] = { type: 'object', required: ['a', 'b'], properties: { a: { $ref: `#/components/schemas/R${i + 1}` }, b: { $ref: `#/components/schemas/R${i + 1}` } } };
  schemas.R30 = { type: 'string' };
  const json = (schema: any) => ({ description: '', content: { 'application/json': { schema } } });
  return readSpec(JSON.stringify({
    openapi: '3.0.3', info: { title: 'mesh', version: '1' },
    paths: {
      '/s': { get: { operationId: 'getS', responses: { 200: json({ $ref: '#/components/schemas/S0' }), default: json({ type: 'object', properties: { error: { $ref: '#/components/schemas/S3' } } }) } } },
      '/list': { get: { operationId: 'listS', responses: { 200: json({ type: 'object', required: ['data'], properties: { data: { type: 'array', items: { $ref: '#/components/schemas/S5' } } } }) } } },
      '/r': { get: { operationId: 'getR', responses: { 200: json({ $ref: '#/components/schemas/R0' }), 404: json({ type: 'object', properties: { m: { type: 'string' } } }) } } },
    },
    components: { schemas },
  }));
}

test('bounds: a mesh of mutually recursive schemas with wide anyOf enumerates fast, and says what it left out', () => {
  const spec = meshDoc();
  const t0 = Date.now();
  for (const op of ['getS', 'listS']) {
    const replies = enumerateReplies(spec, op, { strict: true });
    assert.ok(replies.length > 3 && replies.length <= 40, `${op}: ${replies.length}`);
    for (const { reply, why, documented } of replies) {
      if (!documented) continue;
      assert.deepEqual(checkReal(spec, op, reply), [], `${op}: ${why}`);
      if (reply.status === 200) assert.match(why, /optional fields? left out at the size limit/, `${op}: ${why}`);   // never silently
      assert.ok(JSON.stringify(reply.json).length < 2_000_000);
    }
    assert.match(replies[0].why, /^200, every documented field present, except .*\d+ optional fields left out at the size limit \(nothing deeper than \d+ levels\)$/);
    // breadth first: every first-level field is in the full body, rather than one long chain down p1
    const top = op === 'getS' ? replies[0].reply.json : replies[0].reply.json.data[0];
    for (let k = 1; k <= 7; k++) assert.ok(`p${k}` in top, `${op}: p${k}`);
  }
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
  assert.match(describe(spec, 'getS'), /note: 200: \d+ oneOf\/anyOf alternatives not made as variants/);
  // the 30 kinds are offered as alternatives (until the limit), and the boolean flip is kept
  const whys = enumerateReplies(spec, 'getS', { cap: 200 }).map((r) => r.why);
  assert.ok(whys.some((w) => /^200, kind is alternative 2/.test(w)));
  assert.ok(whys.some((w) => /^200, live true/.test(w)));
  // resolution is shared, not copied per path: the same component is the same object everywhere
  const op = operationOf(spec, 'getS');
  const s0 = op.responses['200'].content['application/json'].schema;
  // (compared with ===, never assert.equal: a failed assert.equal on two of these would try to print a structure with no end)
  assert.ok(s0.properties.p8 === s0 || s0.properties.p8?.$ref !== undefined, 'S0.p8 is S0 again: the shared object, or left as a $ref');
  assert.match(fingerprint(spec, 'getS'), /^[0-9a-f]{64}$/);
});

test('bounds: required fields that alone grow without end are refused in plain words, not run out of memory', () => {
  const spec = meshDoc();
  const replies = enumerateReplies(spec, 'getR');
  assert.deepEqual([...new Set(replies.filter((r) => r.documented).map((r) => r.reply.status))], [404]);
  assert.match(describe(spec, 'getR'), /note: 200: the body is too large to make: its required fields alone pass \d+ values/);
  assert.throws(() => enumerateReplies(spec, 'getR', { strict: true }), /the body is too large to make: its required fields alone pass \d+ values/);
});

test('replies are frozen and share no state a caller could change; the document itself is not frozen', () => {
  const spec = s30();
  const replies = enumerateReplies(spec, 'getUser');
  assert.ok(Object.isFrozen(replies[0].reply.json) && Object.isFrozen(replies[0].reply.json.address));
  assert.throws(() => { 'use strict'; (replies[0].reply.json as any).name = 'changed'; }, TypeError);
  assert.ok(!Object.isFrozen(spec.components.schemas.User.properties.tags.items));
  assert.deepEqual(enumerateReplies(spec, 'getUser'), replies);   // a second run gives the same answers
});

// ───────────────────── review fixes: each quiet wrong answer is now right, or a plain refusal ─────────────────────

// One GET /x operation (id "x") whose 200 response holds `content`; `extra` merges into the document.
const one200 = (content: any, extra: any = {}) => readSpec(JSON.stringify({ openapi: '3.1.0', info: { title: 't', version: '1' },
  paths: { '/x': { get: { operationId: 'x', responses: { 200: { description: 'ok', content, ...(extra.response || {}) }, ...(extra.responses || {}) } } } },
  components: extra.components || {} }));
const jsonDoc = (schema: any, components: any = {}) => one200({ 'application/json': { schema } }, { components });
const fit = (spec: any, json: any, headers?: any) => checkReal(spec, 'x', { status: 200, json, ...(headers ? { headers } : {}) });
const problems = (spec: any, json: any) => fit(spec, json).map((p) => `${p.path} ${p.problem}`);
const bodies = (spec: any) => enumerateReplies(spec, 'x').filter((r) => r.documented && r.reply.status === 200).map((r) => r.reply.json);

test('fix 1: every allOf branch and the base of a oneOf hold on their own; no keyword hides another', () => {
  assert.deepEqual(problems(jsonDoc({ type: 'string', maxLength: 10, allOf: [{ maxLength: 3 }] }), 'abcdefg'), ['body is 7 characters long, but the document says at most 3']);
  assert.deepEqual(problems(jsonDoc({ type: 'integer', minimum: 0, allOf: [{ minimum: 5 }] }), 1), ['body is 1, below the documented minimum 5']);
  assert.deepEqual(problems(jsonDoc({ type: 'string', pattern: '^a', allOf: [{ pattern: 'z$' }] }), 'abc'), ['body "abc" does not match the documented pattern z$']);
  assert.deepEqual(problems(jsonDoc({ allOf: [{ type: 'string', maxLength: 9 }, { type: 'string', maxLength: 2 }] }), 'abcdef'), ['body is 6 characters long, but the document says at most 2']);
  assert.match(problems(jsonDoc({ type: 'string', maxLength: 10, oneOf: [{ maxLength: 2 }, { pattern: '^z' }] }), 'abcde')[0], /^body fits none of the 2 oneOf alternatives/);
  // the builder meets the bounds of every part, and hands out only what fits all of them
  assert.ok(bodies(jsonDoc({ type: 'object', required: ['s'], properties: { s: { type: 'string', maxLength: 10, allOf: [{ maxLength: 3 }] } } })).every((b: any) => b.s.length <= 3));
  assert.deepEqual(bodies(jsonDoc({ type: 'integer', maximum: 100, allOf: [{ minimum: 50 }, { multipleOf: 7 }], multipleOf: 2 })), [56]);
  assert.deepEqual(bodies(jsonDoc({ allOf: [{ const: 'a' }, { const: 'b' }] })), [], 'two consts that disagree: nothing fits');
});

test("fix 2: a oneOf brought in by an allOf branch is checked beside the schema's own; the builder refuses it in plain words", () => {
  const spec = jsonDoc({ allOf: [{ oneOf: [{ type: 'string' }, { type: 'boolean' }] }], oneOf: [{ type: 'integer' }, { type: 'string', maxLength: 1 }] });
  assert.match(problems(spec, 5)[0], /^body fits none of the 2 oneOf alternatives \(closest is alternative 1: body is a number, but the document says string\)/);
  assert.deepEqual(fit(spec, 'a'), []);
  assert.match(describe(spec, 'x'), /note: 200: a schema with its own oneOf that also takes in a oneOf\/anyOf through allOf is checked, but no body is made for it/);
});

test('fix 3: discriminator names come from the reference as written, not from where an alias resolves', () => {
  const components = { schemas: {
    Cat: { $ref: '#/components/schemas/Feline' },
    Feline: { type: 'object', required: ['kind'], properties: { kind: { type: 'string' }, meow: { type: 'boolean' } } },
    Dog: { type: 'object', required: ['kind'], properties: { kind: { type: 'string' }, bark: { type: 'boolean' } } } } };
  const spec = jsonDoc({ oneOf: [{ $ref: '#/components/schemas/Cat' }, { $ref: '#/components/schemas/Dog' }], discriminator: { propertyName: 'kind', mapping: { cat: '#/components/schemas/Cat', dog: 'Dog' } } }, components);
  assert.deepEqual(fit(spec, { kind: 'cat', meow: true }), []);
  assert.deepEqual([...new Set(bodies(spec).map((b: any) => b.kind))], ['cat', 'dog']);
  assert.match(problems(spec, { kind: 'Feline' })[0], /"Feline" does not name any of the alternatives \(alternative 1 \(Cat\), alternative 2 \(Dog\)\)/);
});

test('fix 4: the body is held to the media type its content-type names; JSON lines are read one value per line', () => {
  const spec = one200({
    'application/json': { schema: { type: 'object', required: ['ref'], properties: { ref: { type: 'string' } } } },
    'application/sarif+json': { schema: { type: 'object', required: ['version'], properties: { version: { type: 'string' } } } } });
  const sarif = { version: '2.1.0', runs: [] };
  assert.deepEqual(fit(spec, sarif, { 'Content-Type': 'application/sarif+json; charset=utf-8' }), []);
  assert.deepEqual(fit(spec, sarif, { 'content-type': 'application/json' }).map((p) => p.path), ['body.ref']);
  assert.deepEqual(fit(spec, sarif), [], 'without a content-type, fitting one documented media type is enough');
  assert.deepEqual(fit(spec, sarif, { 'content-type': 'text/html' }), [{ path: 'body', problem: 'came back as text/html, but the document lists only application/json, application/sarif+json' }]);
  const nd = one200({ 'application/x-ndjson': { schema: { type: 'object', required: ['a'], properties: { a: { type: 'integer' } } } } });
  assert.deepEqual(checkReal(nd, 'x', { status: 200, text: '{"a":1}\n{"a":2}\n' }), []);
  assert.deepEqual(checkReal(nd, 'x', { status: 200, text: '{"a":1}\n{"a":"two"}\n' }), [{ path: 'body[line 2].a', problem: 'is a string, but the document says integer' }]);
  const reply = enumerateReplies(nd, 'x')[0].reply;
  assert.deepEqual([reply.headers['content-type'], reply.text, reply.json], ['application/x-ndjson', '{"a":1}\n', undefined]);
  // the reply carries the media type it was built from, whatever order the document lists them in
  const swapped = one200({ 'application/vnd.x+json': { schema: { type: 'array' } }, 'application/json': { schema: { type: 'object', required: ['a'], properties: { a: { type: 'integer' } } } } });
  assert.deepEqual(enumerateReplies(swapped, 'x')[0].reply, { status: 200, headers: { 'content-type': 'application/json' }, json: { a: 1 } });
});

test('fix 5: fingerprint follows $ref inside examples, ignores prose, and notices a reordering', () => {
  const base = () => JSON.parse(JSON.stringify({ openapi: '3.1.0', info: { title: 't', version: '1' },
    paths: { '/x': { get: { operationId: 'x', responses: { 200: { description: 'ok', content: {
      'application/json': { schema: { $ref: '#/components/schemas/P' }, examples: { one: { summary: 'An example', value: { a: 1 } } } },
      'application/vnd.x+json': { examples: { two: { $ref: '#/components/examples/E' } } } } } } } } },
    components: { schemas: { P: { title: 'Pet', type: 'object', properties: { a: { type: 'integer', title: 'A' } } } }, examples: { E: { summary: 'E', value: { b: 1 } } } } }));
  const fp = (d: any) => fingerprint(readSpec(JSON.stringify(d)), 'x');
  const f0 = fp(base());
  const edit = (change: (d: any) => void) => { const d = base(); change(d); return fp(d); };
  const content = (d: any) => d.paths['/x'].get.responses[200].content;
  assert.equal(edit((d) => { d.components.schemas.P.title = 'Animal'; }), f0, 'a title is prose');
  assert.equal(edit((d) => { content(d)['application/json'].examples.one.summary = 'Other words'; }), f0, "an Example's summary is prose");
  assert.equal(edit((d) => { d.components.examples.E.description = 'more words'; d.components.schemas.P['x-note'] = 'internal'; }), f0, 'x- extensions are not answers');
  assert.notEqual(edit((d) => { d.components.examples.E.value = { b: 2 }; }), f0, 'an example reached through $ref is an answer');
  assert.notEqual(edit((d) => { content(d)['application/json'].examples.one.value = { a: 2 }; }), f0);
  assert.notEqual(edit((d) => { const c = content(d); d.paths['/x'].get.responses[200].content = { 'application/vnd.x+json': c['application/vnd.x+json'], 'application/json': c['application/json'] }; }), f0, 'key order is hashed');
});

test('fix 6: minProperties, maxProperties, uniqueItems, propertyNames, dependentRequired, contains, patternProperties beside properties, if/then/else', () => {
  assert.deepEqual(problems(jsonDoc({ type: 'array', uniqueItems: true }), [1, 1]), ['body has the same item twice ([0] and [1]), but the document says the items are unique']);
  assert.deepEqual(problems(jsonDoc({ type: 'object', minProperties: 1 }), {}), ['body has 0 properties, but the document says at least 1']);
  assert.deepEqual(problems(jsonDoc({ type: 'object', maxProperties: 1 }), { a: 1, b: 2 }), ['body has 2 properties, but the document says at most 1']);
  assert.deepEqual(problems(jsonDoc({ type: 'object', propertyNames: { maxLength: 1 } }), { abc: 1 }), ['body.abc has a name the document does not allow (propertyNames: the name is 3 characters long, but the document says at most 1)']);
  assert.deepEqual(problems(jsonDoc({ type: 'object', dependentRequired: { a: ['b'] } }), { a: 1 }), ['body.b is missing, but the document says it is required when a is present']);
  assert.deepEqual(problems(jsonDoc({ type: 'array', contains: { type: 'string' }, maxContains: 1 }), [1]), ['body has 0 items that fit its "contains" schema, but the document says at least 1']);
  assert.deepEqual(problems(jsonDoc({ type: 'array', contains: { type: 'string' }, maxContains: 1 }), ['a', 'b']), ['body has 2 items that fit its "contains" schema, but the document says at most 1']);
  assert.deepEqual(problems(jsonDoc({ type: 'object', properties: { ab: { type: 'string' } }, patternProperties: { '^a': { maxLength: 1 } } }), { ab: 'xyz' }), ['body.ab is 3 characters long, but the document says at most 1']);
  const cond = jsonDoc({ type: 'object', if: { required: ['a'] }, then: { required: ['b'] }, else: { required: ['c'] } });
  assert.deepEqual(problems(cond, { a: 1 }), ['body.b is missing, but the document says it is required']);
  assert.deepEqual(problems(cond, {}), ['body.c is missing, but the document says it is required']);
  assert.deepEqual(fit(cond, { a: 1, b: 2 }), []);
  // the enumerator hands out only bodies that pass all of these
  assert.deepEqual(bodies(jsonDoc({ type: 'object', minProperties: 1 })), [{ key: 'value' }]);
  assert.deepEqual(bodies(jsonDoc({ type: 'object', required: ['a', 'b'], properties: { a: { type: 'string' }, b: { type: 'string' } }, maxProperties: 1 })), []);
  assert.match(describe(jsonDoc({ type: 'object', required: ['a', 'b'], properties: { a: { type: 'string' }, b: { type: 'string' } }, maxProperties: 1 }), 'x'), /note: dropped 200, every documented field present: the body made does not fit the document \(body has 2 properties, but the document says at most 1\)/);
});

test('fix 7: text bodies are made from the schema and checked; what cannot be checked says so', () => {
  const text = (content: any) => enumerateReplies(one200(content), 'x').filter((r) => r.documented && r.reply.status === 200).map((r) => [r.reply.text, r.why]);
  assert.deepEqual(text({ 'text/plain': { schema: { type: 'integer', minimum: 5 } } }), [['5', '200 as documented, a text/plain body']]);
  assert.deepEqual(text({ 'text/plain': { schema: { type: 'string', enum: ['ok', 'fail'] } } }), [['ok', '200 as documented, a text/plain body']]);
  assert.deepEqual(text({ 'text/plain': { schema: { type: 'string', pattern: '^(ok|fail)$' } } }), []);
  assert.match(describe(one200({ 'text/plain': { schema: { type: 'string', pattern: '^(ok|fail)$' } } }), 'x'), /note: 200: no reply made: no text\/plain text this can make fits the document's schema/);
  assert.deepEqual(text({ 'application/xml': { schema: { type: 'object', properties: { a: { type: 'string' } } }, example: '<a/>' } }),
    [['<a/>', '200 as documented, a application/xml body (text body not checked against the document: its schema describes a structure, which is not read from application/xml text)']]);
  const spec = one200({ 'text/plain': { schema: { type: 'string', enum: ['ok'] } } });
  assert.deepEqual(checkReal(spec, 'x', { status: 200, text: 'nope' }), [{ path: 'body', problem: '"nope" is not one of the documented values ("ok")' }]);
  assert.deepEqual(checkReal(spec, 'x', { status: 200, text: 'ok' }), []);
});

test('fix 8: headers in simple style; a required header that cannot be made means no documented reply, noted', () => {
  const spec = one200({ 'application/json': { schema: { type: 'object' } } }, { response: { headers: {
    'X-List': { schema: { type: 'array', items: { type: 'string', enum: ['a'] } } },
    'X-Obj': { schema: { type: 'object', properties: { a: { type: 'integer' }, b: { type: 'string', enum: ['z'] } } } },
    'X-Exp': { explode: true, schema: { type: 'object', properties: { a: { type: 'integer' } } } } } },
    responses: { 201: { description: 'made', headers: { 'X-Req': { required: true, schema: { type: 'string', pattern: '^(a|b)$' } } } } } });
  const replies = enumerateReplies(spec, 'x');
  assert.deepEqual(replies[0].reply.headers, { 'x-list': 'a,a', 'x-obj': 'a,1,b,z', 'x-exp': 'a=1', 'content-type': 'application/json' });
  assert.ok(!replies.some((r) => r.reply.status === 201));
  assert.match(describe(spec, 'x'), /note: 201: no reply made: the required header X-Req could not be made from its schema/);
  assert.throws(() => enumerateReplies(spec, 'x', { strict: true }), /the required header X-Req could not be made/);
});

test('fix 9: a pattern JS reads only without the u flag is still judged; one it cannot read at all is reported', () => {
  assert.deepEqual(problems(jsonDoc({ type: 'string', pattern: '^[a-z\\_]+$' }), 'ABC!'), ['body "ABC!" does not match the documented pattern ^[a-z\\_]+$']);
  assert.deepEqual(fit(jsonDoc({ type: 'string', pattern: '^[a-z\\_]+$' }), 'a_b'), []);
  assert.deepEqual(problems(jsonDoc({ type: 'string', pattern: '^(a' }), 'a'), ['body could not be judged: the documented pattern ^(a is not a regular expression this checker can read']);
});

test('fix 10: no false flags: untyped schemas allow any type and null, as JSON Schema says', () => {
  assert.deepEqual(fit(jsonDoc({ properties: { a: { type: 'string' } } }), 'hello'), []);
  assert.deepEqual(fit(jsonDoc({ properties: { a: { type: 'string' } } }), null), []);
  assert.deepEqual(fit(jsonDoc({ allOf: [{ description: 'x' }] }), null), []);
  assert.deepEqual(fit(jsonDoc({ oneOf: [{ type: 'string' }, {}] }), null), []);
  assert.deepEqual(problems(jsonDoc({ oneOf: [{ type: 'string' }, {}] }), 'a'), ['body fits more than one of the oneOf alternatives, but oneOf needs exactly one']);
  // and no false passes: a type rules out null even when the enum lists it, unless nullable says otherwise
  assert.deepEqual(problems(jsonDoc({ type: 'string', enum: ['a', null] }), null), ['body is null, but the document does not allow null here']);
  assert.deepEqual(bodies(jsonDoc({ type: 'object', required: ['s'], properties: { s: { type: 'string', enum: ['a', null] } } })), [{ s: 'a' }]);
});

test('kept on purpose: nullable: true lets null through; a discriminator checks only the alternative it names', () => {
  assert.deepEqual(fit(jsonDoc({ type: 'string', nullable: true, enum: ['a'] }), null), []);
  assert.deepEqual(fit(jsonDoc({ allOf: [{ type: 'object' }], nullable: true }), null), []);
  assert.deepEqual(fit(jsonDoc({ $ref: '#/components/schemas/X', nullable: true }, { schemas: { X: { type: 'object' } } }), null), []);
  const both = { type: 'object', properties: { kind: { type: 'string' } } };
  const spec = jsonDoc({ oneOf: [{ $ref: '#/components/schemas/A' }, { $ref: '#/components/schemas/B' }], discriminator: { propertyName: 'kind' } }, { schemas: { A: both, B: both } });
  assert.deepEqual(fit(spec, { kind: 'A' }), [], 'A and B both fit; the discriminator picked A');
});

test('fix 11: YAML reads these as YAML does, or refuses naming the line', () => {
  assert.equal(readYaml('v: |+\n  a\n').v, 'a\n');
  assert.equal(readYaml('v: >+\n  a\n\n').v, 'a\n\n');
  assert.equal(readYaml('v: "a\\ \n  b"\n').v, 'a  b');
  assert.deepEqual(readYaml('v: ["a\n\n  b"]\n').v, ['a\nb']);
  assert.equal(readYaml('v: |\n  a\n    \n  b\n').v, 'a\n  \nb\n');
  assert.deepEqual(readYaml('1.0: a\nnull: b\n0x10: c\n'), { '1.0': 'a', null: 'b', '0x10': 'c' }, 'keys are kept as written');
  assert.throws(() => readYaml('v: {? a: b}\n'), /line 1: complex keys/);
  assert.throws(() => readYaml('v: "a\\\n\n  b"\n'), /line 3: an escaped line break .* followed by an empty line/);
  assert.throws(() => readYaml('v: "a"#c\n'), /line 1: a comment needs a space before its #/);
  assert.throws(() => readYaml('v: [-1, - 1]\n'), /line 1: "- " cannot start a value/);
  assert.throws(() => readYaml('v: %x\n'), /line 1: a plain value cannot start with %/);
  assert.throws(() => readYaml('v: |\n    \n  a\n'), /line 2: a line of spaces at the start of a block scalar/);
  assert.throws(() => readYaml('v: [a,\nb]\n'), /line 2: a line that continues the \[ opened on line 1 must be indented past its key/);
});

test('fix 12: __proto__ is an ordinary property name; JSON with a repeated key is refused; openapi: 3.0 unquoted is 3.0', () => {
  const spec = readSpec('openapi: 3.0\ninfo: {title: t, version: "1"}\npaths:\n  /x:\n    get:\n      operationId: x\n      responses:\n        "200":\n          description: ok\n          content:\n            application/json:\n              schema:\n                type: object\n                additionalProperties: false\n                required: [__proto__]\n                properties:\n                  __proto__: {type: integer}\n');
  assert.deepEqual(fit(spec, JSON.parse('{"__proto__": 1}')), []);
  assert.deepEqual(problems(spec, {}), ['body.__proto__ is missing, but the document says it is required']);
  assert.deepEqual(bodies(spec).map((b: any) => JSON.stringify(b)), ['{"__proto__":1}']);
  assert.throws(() => readSpec('{"openapi":"3.0.3","paths":{"/x":{"get":{"responses":{"200":{"description":"a"},"200":{"description":"b"}}}}}}'), /JSON line 1: the key "200" appears twice in one object/);
  assert.equal(readSpec('openapi: 3.1\ninfo: {}\npaths: {}\n').openapi, 3.1);
});

test('suspicions settled: a schema that contains itself in place is refused in plain words; an Example value is data', () => {
  const selfRef = jsonDoc({ $ref: '#/components/schemas/A' }, { schemas: { A: { allOf: [{ $ref: '#/components/schemas/A' }] } } });
  assert.throws(() => fit(selfRef, 1), /#\/components\/schemas\/A\) contains itself through allOf\/oneOf\/anyOf\/not\/if with nothing in between/);
  assert.match(describe(selfRef, 'x'), /note: 200: a schema \(#\/components\/schemas\/A\) contains itself/);
  const mutual = jsonDoc({ $ref: '#/components/schemas/A' }, { schemas: { A: { oneOf: [{ $ref: '#/components/schemas/B' }, { type: 'string' }] }, B: { anyOf: [{ $ref: '#/components/schemas/A' }] } } });
  assert.throws(() => fit(mutual, 1), /contains itself/);
  const ex = one200({ 'application/json': { examples: { one: { value: { $ref: '#/components/schemas/Nope', name: 'x' } } } } });
  assert.deepEqual(bodies(ex), [{ $ref: '#/components/schemas/Nope', name: 'x' }]);
  assert.match(fingerprint(ex, 'x'), /^[0-9a-f]{64}$/);
});
