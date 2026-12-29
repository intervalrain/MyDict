import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ROUND, TOPICS, answerQuestion, marked, nextRound, shuffled, topicState } from '../extension/lib/grammar.js';
import { BACKED_UP, makeBackup, mergeGrammar, readBackup } from '../extension/lib/backup.js';

const file = (path) => new URL(`../extension/${path}`, import.meta.url);
const day = (n) => new Date(2027, 0, n, 12).getTime();
const list = (n) => Array.from({ length: n }, (_, i) => ({ id: `q${i}` }));

test('every topic has a file, and every file is a topic', () => {
  assert.deepEqual(TOPICS.map((t) => `${t.id}.json`).sort(), readdirSync(file('data/grammar')).sort());
});

test('no question is in two topics, and labels differ', () => {
  const all = TOPICS.flatMap(({ id }) => JSON.parse(readFileSync(file(`data/grammar/${id}.json`), 'utf8')).questions);
  for (const key of ['id', 'text']) assert.equal(new Set(all.map((q) => q[key])).size, all.length, key);
  assert.equal(new Set(TOPICS.map((t) => t.label)).size, TOPICS.length);
});

test('the README names every topic', () => {
  const readme = readFileSync(new URL('../README.zh-TW.md', import.meta.url), 'utf8');
  for (const { label } of TOPICS) assert.ok(readme.includes(label), label);
});

test('answers of one topic do not count for another', () => {
  const progress = Object.fromEntries(list(3).map(({ id }) => [id, answerQuestion(undefined, false, day(1))]));
  assert.equal(topicState(list(3), progress, day(1)).weak, true);
  assert.deepEqual(topicState([{ id: 'other' }], progress, day(1)), { total: 1, seen: 0, due: 0, score: null, weak: false });
});

for (const { id } of TOPICS) {
  const { lesson, questions } = JSON.parse(readFileSync(file(`data/grammar/${id}.json`), 'utf8'));

  test(`${id}: has a lesson whose stars come in pairs`, () => {
    assert.ok(lesson.length);
    for (const s of lesson) {
      assert.ok(s.title && (s.text || s.items.length));
      for (const x of s.items) assert.ok(x.label && x.text.split('*').length % 2 === 1, x.text);
    }
  });

  test(`${id}: has 20 questions with one gap, four different choices, a translation and an explanation`, () => {
    assert.equal(questions.length, 20);
    assert.equal(new Set(questions.map((q) => q.id)).size, 20);
    assert.equal(new Set(questions.map((q) => q.text)).size, 20);
    for (const q of questions) {
      assert.ok(q.id.startsWith(`${id}-`), q.id);
      assert.equal(q.text.split('___').length, 2, q.id);
      assert.equal(q.others.length, 3, q.id);
      assert.equal(new Set([q.answer, ...q.others]).size, 4, q.id);
      for (const text of [q.zh, q.why]) assert.match(text, /[\u4e00-\u9fff].*[。？]$/, q.id);
      // The choices are shuffled, so an explanation must not name them by letter or number.
      assert.doesNotMatch(q.why, /[（(][A-D][）)]|選項/, q.id);
    }
  });
}

test('a wrong question returns tomorrow, then on the schedule of the flashcards', () => {
  const wrong = answerQuestion(undefined, false, day(1));
  assert.deepEqual([wrong.status, wrong.review.due], ['learning', '2027-01-02']);
  const right = answerQuestion(wrong, true, day(2));
  assert.equal(right.review.due, '2027-01-05');
  assert.equal(answerQuestion(right, false, day(5)).review.due, '2027-01-06');
});

test('a question that is right at once is done, until it is answered wrong', () => {
  const right = answerQuestion(undefined, true, day(1));
  assert.equal(right.status, 'known');
  assert.equal(answerQuestion(right, true, day(2)).status, 'known');
  assert.deepEqual(answerQuestion(right, false, day(2)).review.due, '2027-01-03');
});

test('a round has the due questions first, then new ones, then those answered the longest ago', () => {
  const questions = list(12);
  const progress = { q5: answerQuestion(undefined, false, day(1)), q0: answerQuestion(undefined, true, day(1)) };
  const round = nextRound(questions, progress, day(2)).map((q) => q.id);
  assert.equal(round.length, ROUND);
  assert.deepEqual(round.slice(0, 2), ['q5', 'q1']);
  assert.ok(!round.includes('q0'));
  assert.ok(!nextRound(questions, progress, day(1)).some((q) => q.id === 'q5'), 'not due on the same day');
  const all = Object.fromEntries(list(3).map(({ id }, i) => [id, answerQuestion(undefined, true, day(3 - i))]));
  assert.deepEqual(nextRound(list(3), all, day(9)).map((q) => q.id), ['q2', 'q1', 'q0']);
});

test('a topic is weak after three wrong answers among the last ten', () => {
  const questions = list(13);
  const progress = {};
  assert.deepEqual(topicState(questions, progress, day(1)), { total: 13, seen: 0, due: 0, score: null, weak: false });
  questions.slice(0, 3).forEach(({ id }, i) => { progress[id] = answerQuestion(undefined, false, day(1) + i); });
  assert.deepEqual(topicState(questions, progress, day(2)), { total: 13, seen: 3, due: 3, score: 0, weak: true });
  questions.slice(3).forEach(({ id }, i) => { progress[id] = answerQuestion(undefined, true, day(2) + i); });
  assert.deepEqual(topicState(questions, progress, day(2)), { total: 13, seen: 13, due: 3, score: 100, weak: false });
});

test('shuffling keeps every choice, and stars mark words', () => {
  assert.deepEqual(shuffled(['a', 'b', 'c', 'd'], () => 0), ['b', 'c', 'd', 'a']);
  assert.deepEqual(shuffled(['a', 'b', 'c', 'd']).sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(marked('a *big* one'), [{ text: 'a ', hit: false }, { text: 'big', hit: true }, { text: ' one', hit: false }]);
});

test('grammar answers are in the backup, and restoring keeps the latest answer of each question', () => {
  assert.ok(BACKED_UP.includes('grammar'));
  const old = answerQuestion(undefined, false, day(1));
  const later = answerQuestion(old, true, day(2));
  const read = (grammar) => readBackup(makeBackup([], { grammar }, day(3))).settings.grammar;
  assert.deepEqual(read({ q0: later }), { q0: later });
  for (const bad of [[], 'x', { q0: null }, { q0: { status: 'learning', review: { step: 0, due: '', answers: [] } } }]) assert.equal(read(bad), undefined);
  assert.deepEqual(mergeGrammar({ q0: later, q1: old }, { q0: old, q2: old }), { q0: later, q1: old, q2: old });
  assert.deepEqual(mergeGrammar({ q0: old }, { q0: later }), { q0: later });
  assert.deepEqual(mergeGrammar(undefined, { q0: old }), { q0: old });
});
