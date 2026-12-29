import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wordForms } from '../extension/lib/forms.js';

const read = async (path) => JSON.parse(await readFile(new URL(`../extension/data/${path}.json`, import.meta.url), 'utf8'));
const load = (letter) => read(`forms/${letter}`);
const look = (word, lemma = '') => wordForms({ word, lemma }, load);

test('a word comes with its family and their parts of speech', async () => {
  const { family } = await look('comply');
  assert.deepEqual(family, [{ word: 'compliance', pos: '名詞' }, { word: 'compliant', pos: '形容詞' }]);
  assert.deepEqual((await look('choose')).family, [{ word: 'choice', pos: '名詞' }]);
  assert.ok((await look('success')).family.some((w) => w.word === 'successful' && w.pos === '形容詞'));
});

test('words that only look related are not in the family', async () => {
  for (const [word, other] of [['container', 'continent'], ['tow', 'tower'], ['confident', 'confidential'], ['luggage', 'lug'], ['tend', 'tender'], ['let', 'letter'], ['must', 'musty']]) {
    assert.ok(!(await look(word))?.family.some((w) => w.word === other), `${word}: ${other}`);
  }
});

test('irregular forms are marked, and equal forms are shown once', async () => {
  const { forms } = await look('choose');
  assert.deepEqual(forms.slice(0, 2), [{ label: '過去式', form: 'chose', irregular: true }, { label: '過去分詞', form: 'chosen', irregular: true }]);
  assert.deepEqual((await look('comply')).forms[0], { label: '過去式／過去分詞', form: 'complied', irregular: false });
  assert.deepEqual((await look('good')).forms.map((f) => f.form), ['better', 'best']);
  assert.deepEqual((await look('analysis')).forms, [{ label: '複數', form: 'analyses', irregular: true }]);
});

test('an inflected word shows the forms of its base, and an unknown word shows nothing', async () => {
  assert.equal((await look('chosen', 'choose')).word, 'choose');
  assert.equal(await look('zzzz'), null);
  assert.equal(await look("o'clock"), null);
});

test('every word of a family can be looked up', async () => {
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    const [shard, forms] = await Promise.all([read(letter), load(letter)]);
    for (const [word, [, family]] of Object.entries(forms)) {
      // Families share their first letter.
      for (const [other, pos] of family) assert.ok(Object.hasOwn(shard, other) && 'nvar'.includes(pos), `${word}: ${other}`);
    }
  }
});
