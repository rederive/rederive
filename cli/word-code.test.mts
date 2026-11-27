// wordCode is glue over a parser (acorn) and three held words (pieceDeclaration, declaredNames, piecesTaken); it is not a word
// itself. These are the answers it gave when it stopped being held as one, kept so an edit cannot move them unnoticed.
// Run: npx tsx --test cli/word-code.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wordCode } from './locks/wordCode.mjs';

const kept = JSON.parse(readFileSync(new URL('./locks/wordCode.answers.json', import.meta.url), 'utf8'));

test('wordCode still gives every answer it was held to', () => {
  assert.equal(kept.length, 140);
  for (const { args, answer, throws } of kept) {
    if (throws) { assert.throws(() => wordCode(...args), `should throw for ${JSON.stringify(args).slice(0, 120)}`); continue; }
    assert.equal(wordCode(...args) ?? null, answer, JSON.stringify(args).slice(0, 120));
  }
});
