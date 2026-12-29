import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITE, makeSet, missed, suggestWords } from '../extension/lib/practice.js';
import { dayOf } from '../extension/lib/schedule.js';
import { choicesFor, clozeOf } from '../site/practice.js';

const DAY = 864e5;
const now = new Date(2026, 11, 30, 12).getTime();
const record = (word, { due = 5, exams = '', status = 'learning', savedAt = 0, answers = [] } = {}) =>
  ({ lang: 'en', word, zh: word, exams, status, savedAt, contexts: [{ sentence: 'a sentence', url: 'https://a.example', title: 'secret' }], review: { step: 2, due: dayOf(now, due), answers } });
const forgot = (days) => [{ at: now - days * DAY, remembered: false }];

test('the words forgotten lately come first, then those due, then new ones up to 10', () => {
  const rest = Array.from({ length: 12 }, (_, i) => record(`new${i}`, { savedAt: i }));
  const words = suggestWords([...rest, record('due', { due: 0 }), record('long ago', { answers: forgot(20) }), record('forgotten', { answers: forgot(1) }), record('known', { status: 'known', answers: forgot(1) })], '', now);
  assert.deepEqual(words.slice(0, 3), ['forgotten', 'due', 'new11']);
  assert.equal(words.length, 10);
  assert.ok(!words.includes('known'));
});

test('at most 20 words are suggested, those of the exam first', () => {
  const words = suggestWords([...Array.from({ length: 30 }, (_, i) => record(`w${i}`, { due: 0 })), record('exam', { due: 0, exams: 'b' })], 'b', now);
  assert.equal(words.length, 20);
  assert.equal(words[0], 'exam');
});

test('the website gets the words, their sentences, the language, the exam and the style, and nothing else', () => {
  const look = { style: 'animals', scheme: '' };
  assert.deepEqual(makeSet('en', 'b', look, [record('invoice')], now), { id: now, lang: 'en', mode: 'b', look, words: ['invoice'], sentences: { invoice: ['a sentence'] } });
});

test('a mistake makes a word due tomorrow, once for each set', () => {
  const next = missed(record('a', { due: 9 }), now, now + 5);
  assert.deepEqual(next.review, { step: 1, due: dayOf(now, 1), answers: [{ at: now + 5, remembered: false }] });
  assert.equal(missed(next, now, now + 9), undefined);
  const learned = missed(record('a', { status: 'known' }), now, now + 5);
  assert.equal(learned.status, 'learning');
  assert.equal(learned.review.due, dayOf(now, 1));
  const { review, ...old } = record('a');
  assert.equal(missed(old, now, now + 5).review.due, dayOf(now, 1));
});

test('only the website may talk to the extension', () => {
  const manifest = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url)));
  assert.deepEqual(manifest.externally_connectable, { matches: [`${SITE}/*`] });
  assert.match(SITE, /^https:/);
});

test('the choices have the right word, and none that means the same', () => {
  const entry = { word: 'buy', zh: 'vt. 購買, 買' };
  const others = [{ word: 'purchase', zh: 'v. 購買' }, { word: 'sell', zh: 'v. 銷售' }];
  const fillers = ['一般', '兩個', '三月', '四季'].map((zh, i) => ({ word: `f${i}`, zh }));
  const choices = choicesFor(entry, others, fillers);
  assert.equal(new Set(choices).size, 4);
  assert.ok(choices.includes('buy') && choices.includes('sell') && !choices.includes('purchase'));
});

test('wrong choices of the same part of speech come first', () => {
  const entry = { word: 'buy', zh: 'vt. 購買' };
  const nouns = ['桌子', '椅子', '窗戶'].map((zh, i) => ({ word: `n${i}`, zh: `n. ${zh}` }));
  const verbs = ['奔跑', '跳躍', '唱歌'].map((zh, i) => ({ word: `v${i}`, zh: `vi. ${zh}` }));
  assert.deepEqual(choicesFor(entry, nouns, verbs).sort(), ['buy', 'v0', 'v1', 'v2']);
  const korean = [{ word: 'k1', zh: '動 奔跑' }, { word: 'k2', zh: '名 桌子' }, { word: 'k3', zh: '動 跳躍' }, { word: 'k4', zh: '動 唱歌' }];
  assert.ok(!choicesFor({ word: '사다', zh: '動 購買' }, korean, []).includes('k2'));
});

test('the sentences of the website have a translation, and a page to name as the source', () => {
  const files = [...'abcdefghijklmnopqrstuvwxyz'].map((l) => JSON.parse(readFileSync(new URL(`../site/sentences/${l}.json`, import.meta.url))));
  const rows = files.flatMap((f) => Object.values(f)).flat();
  assert.ok(files.flatMap((f) => Object.keys(f)).length > 5000);
  for (const [en, zh, id] of rows) assert.ok(/^[A-Z].*[.?!]$/.test(en) && /\p{Script=Han}/u.test(zh) && Number.isInteger(id), en);
});

test('the gap needs an example that has the word, and more than the word', async () => {
  const marks = async (s) => s.split(/(\w+)/).filter(Boolean).map((text) => ({ text, hit: text === 'tea' }));
  const found = await clozeOf([{ en: 'coffee', zh: '' }, { en: 'tea!', zh: '' }, { en: 'hot tea', zh: '熱茶' }], marks);
  assert.equal(found.zh, '熱茶');
  assert.equal(await clozeOf([{ en: 'coffee', zh: '' }], marks), null);
});
