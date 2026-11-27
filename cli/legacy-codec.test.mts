// decodeLegacy and encodeLegacy are held by recorded answers and contracts (rules/decodeLegacy.sir, rules/encodeLegacy.sir), but the
// recorder cannot write down an answer that holds a boxed wrapper or a regular expression, so those two rows of decodeLegacy are
// held here instead. Run: npx tsx --test cli/legacy-codec.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeLegacy, encodeLegacy } from './sir/legacy.mjs';

const boxed = (k: unknown, v?: unknown) => decodeLegacy({ __t: 'boxed', k, v });

test('a boxed row reads its payload first, then boxes it by kind', () => {
  assert.deepEqual(boxed('Number', 4), new Number(4));
  assert.deepEqual(boxed('Number', '7'), new Number(7));
  assert.ok(Object.is(boxed('Number', { __t: 'num', v: '-0' }).valueOf(), -0), 'a boxed -0 written out reads back as a boxed -0');
  assert.ok(Number.isNaN(boxed('Number').valueOf()));
  assert.deepEqual(boxed('Number', null), new Number(0));
  assert.deepEqual(boxed('String', 'hi'), new String('hi'));
  assert.deepEqual(boxed('String', { a: 1 }), new String('[object Object]'));
  assert.deepEqual(boxed('String'), new String('undefined'));
  assert.deepEqual(boxed('Boolean', 0), new Boolean(false));
  assert.deepEqual(boxed('Boolean', []), new Boolean(true));
});

test('a boxed row of any other kind is a boxed bool of its payload', () => {
  assert.deepEqual(boxed('Other', 5), new Boolean(true));
  assert.deepEqual(boxed(undefined, 0), new Boolean(false));
  assert.deepEqual(boxed(['Number'], ''), new Boolean(false));
});

test('a tag with its list missing is empty, and a tag no row names is an ordinary map', () => {
  assert.deepEqual(decodeLegacy({ __t: 'set' }), new Set());
  assert.deepEqual(decodeLegacy({ __t: 'map' }), new Map());
  assert.deepEqual(decodeLegacy({ __t: 'sparse', length: 2 }), new Array(2));
  assert.deepEqual(decodeLegacy({ __t: 'zzz', a: { __t: 'undef' } }), { __t: 'zzz', a: undefined });
});

test('a regex row builds the host regular expression, and throws where the host does', () => {
  const re = (source?: unknown, flags?: unknown) => decodeLegacy({ __t: 'regex', source, flags });
  assert.deepEqual([re('a/b', 'gi').source, re('a/b', 'ig').flags], ['a\\/b', 'gi']);
  assert.equal(re().source, '(?:)');
  assert.equal(re(5, ['g']).toString(), '/5/g');
  assert.equal(re('{').source, '{');
  for (const [s, f] of [['(', ''], ['a', 'gg'], ['a', 'uv'], ['a', null], ['{', 'u'], ['a{2,1}', '']] as const) assert.throws(() => re(s, f));
});

test('what decodeLegacy builds, encodeLegacy spells back', () => {
  for (const tag of [{ __t: 'boxed', k: 'Number', v: 4 }, { __t: 'boxed', k: 'String', v: 'hi' }, { __t: 'boxed', k: 'Boolean', v: true }, { __t: 'regex', source: 'x', flags: 'gy' }])
    assert.deepEqual(encodeLegacy(decodeLegacy(tag)), tag);
});
