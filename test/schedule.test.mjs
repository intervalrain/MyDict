import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lookupLocal } from '../extension/lib/dictionary.js';
import { highlight } from '../extension/lib/highlight.js';
import { answer, dayOf, daysUntil, dueWords, isDue, restart, saveWord } from '../extension/lib/schedule.js';

const at = (day, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).getTime(); // December 2026
const entry = { word: 'invoice', zh: '發票', exams: 'b' };
const saved = (now, more) => ({ ...saveWord(undefined, entry, { sentence: 'a' }, now), ...more });

test('a new word is due on the next day, which starts at midnight', () => {
  const word = saved(at(1, 23, 59));
  assert.equal(isDue(word, at(1, 23, 59)), false);
  assert.equal(isDue(word, at(2, 0, 1)), true);
});

test('dates pass the end of a month and a year', () => {
  assert.equal(dayOf(at(31), 1), '2027-01-01');
  assert.equal(dayOf(at(29), 30), '2027-01-28');
});

test('a remembered word returns after 1, 3, 7, 14 and 30 days, and is then learned', () => {
  let word = saved(at(1));
  let day = 2;
  for (const days of [1, 3, 7, 14, 30]) {
    word = answer(word, true, at(day));
    assert.equal(word.review.due, dayOf(at(day), days));
    assert.equal(word.status, 'learning');
    day += days;
  }
  word = answer(word, true, at(day));
  assert.equal(word.status, 'known');
  assert.equal(isDue(word, at(day + 100)), false);
});

test('a forgotten word is due tomorrow, also after it is remembered at the end of the review', () => {
  const word = saved(at(1), { review: { step: 3, due: dayOf(at(5)), answers: [] } });
  const forgotten = answer(word, false, at(5));
  const repeated = answer(forgotten, true, at(5));
  assert.equal(repeated.review.due, dayOf(at(6)));
  assert.equal(answer(repeated, true, at(6)).review.due, dayOf(at(9)), 'the steps start again: 3 days follow');
  assert.deepEqual(repeated.review.answers, [{ at: at(5), remembered: false }, { at: at(5), remembered: true }]);
});

test('words saved before reviews existed are due at once, oldest first', () => {
  const old = (word, savedAt) => ({ word, exams: '', status: 'learning', savedAt, contexts: [] });
  const list = dueWords([old('b', 2), saved(at(1)), old('a', 1), { ...old('c', 0), status: 'known' }], '', at(1));
  assert.deepEqual(list.map((r) => r.word), ['a', 'b']);
  assert.equal(answer(list[0], true, at(1)).review.due, dayOf(at(2)));
});

test('words of the exam mode come first, and no due word is left out', () => {
  const word = (name, exams, due) => ({ word: name, exams, status: 'learning', savedAt: 0, review: { step: 1, due, answers: [] } });
  const words = [word('x', '', '2026-12-01'), word('y', 'b', '2026-12-05'), word('z', 'tb', '2026-12-03')];
  assert.deepEqual(dueWords(words, 'b', at(10)).map((r) => r.word), ['z', 'y', 'x']);
  assert.deepEqual(dueWords(words, '', at(10)).map((r) => r.word), ['x', 'z', 'y']);
});

test('saving a learned word again starts it over, and saving a word in learning only adds the sentence', () => {
  const review = { step: 3, due: dayOf(at(9)), answers: [{ at: 1, remembered: true }] };
  const known = saveWord(saved(at(1), { status: 'known', review }), entry, { sentence: 'b' }, at(5));
  assert.equal(known.status, 'learning');
  assert.deepEqual(known.review, { step: 0, due: dayOf(at(6)), answers: review.answers });
  const learning = saveWord(saved(at(1), { review }), entry, { sentence: 'b' }, at(5));
  assert.deepEqual(learning.review, review);
  assert.deepEqual(learning.contexts.map((c) => c.sentence), ['b', 'a']);
  assert.equal(saveWord(learning, entry, { sentence: 'a' }, at(5)).contexts.length, 2);
  assert.equal(restart(known, at(7)).review.due, dayOf(at(8)));
});

test('the word is highlighted in its sentence, also when inflected', async () => {
  const shard = async (l) => JSON.parse(await readFile(new URL(`../extension/data/${l}.json`, import.meta.url)));
  const hits = async (sentence, word) => {
    const parts = await highlight(sentence, word, (w) => lookupLocal(w, shard));
    assert.equal(parts.map((p) => p.text).join(''), sentence);
    return parts.filter((p) => p.hit).map((p) => p.text);
  };
  assert.deepEqual(await hits('Every invoice must arrive.', 'invoice'), ['invoice']);
  assert.deepEqual(await hits('Send the invoices, 請。', 'invoice'), ['invoices']);
  assert.deepEqual(await hits('She left early.', 'leave'), ['left']);
  assert.deepEqual(await hits("The company's plan", 'company'), ["company's"]);
  assert.deepEqual(await hits('', 'company'), []);
});

test('a word says in how many days it is reviewed', () => {
  const word = saved(at(28));
  assert.equal(daysUntil(word, at(28, 23)), 1);
  assert.equal(daysUntil(word, at(29)), 0);
  assert.equal(daysUntil(word, at(35)), 0, 'overdue');
  assert.equal(daysUntil({ ...word, review: { step: 5, due: '2027-01-28', answers: [] } }, at(29)), 30);
  assert.equal(daysUntil({ ...word, status: 'known' }, at(29)), Infinity);
  assert.equal(daysUntil({ ...word, review: undefined }, at(28)), 0, 'saved before reviews existed');
});
