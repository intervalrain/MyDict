import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wordUsage } from '../extension/lib/usage.js';
import { lookupLocal } from '../extension/lib/dictionary.js';

const text = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const all = JSON.parse(await text('extension/data/usage.json'));
const shard = async (letter) => JSON.parse(await text(`extension/data/${letter}.json`));
const patterns = async (word) => (await wordUsage(await lookupLocal(word, shard), async () => all)).map((u) => u.pattern);

test('a word has its patterns, each with a meaning', async () => {
  assert.deepEqual(await wordUsage({ word: 'tend', lemma: '' }, async () => all), [{ pattern: 'tend to 原V', meaning: '傾向於、往往會……' }]);
  assert.ok((await patterns('look')).includes('look forward to V-ing'));
});

test('an inflected form has the patterns of its base form, unless it has its own', async () => {
  for (const [form, base] of [['tends', 'tend'], ['Avoiding', 'avoid'], ['complied', 'comply'], ['decided', 'decide']]) {
    assert.deepEqual(await patterns(form), all[base].map(([p]) => p), form);
  }
  assert.ok((await patterns('used')).includes('used to 原V'));
});

test('a word without a special pattern has none', async () => {
  for (const word of ['table', 'constructor']) assert.deepEqual(await patterns(word), [], word);
});

test('the bundled patterns are those of the list, and are complete', async () => {
  const lines = (await text('scripts/data/usage.txt')).split('\n').filter((l) => l && !l.startsWith('#'));
  const list = Object.fromEntries(lines.map((l) => l.split(' | ')).map(([w, p]) => [w, p.split('；').map((x) => x.split(' = '))]));
  assert.deepEqual(all, list);
  assert.equal(lines.length, Object.keys(all).length, 'no word is there twice');
  for (const [word, list] of Object.entries(all)) {
    assert.match(word, /^[a-z-]+$/);
    assert.ok(list.length <= 5, `${word}: at most five, so that the card stays short`);
    for (const row of list) {
      assert.equal(row.length, 2, word);
      assert.match(row[1], /[\u4e00-\u9fff]/, `${word}: ${row[0]}`);
      assert.doesNotMatch(row[0], /\bV\b(?!-ing)(?<!原V)/, `${word}: the notation is 原V`);
    }
  }
});

test('the card, the library and the flashcards show the patterns', async () => {
  for (const file of ['content.js', 'library.js']) assert.match(await text(`extension/${file}`), /常用文法/, file);
  assert.match(await text('extension/review.js'), /usageList\(usage, record\.lang\)/);
});
