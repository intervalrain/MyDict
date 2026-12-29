import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf } from '../extension/lib/schedule.js';
import { forecast, hardest, perDay, stages, streak, totals } from '../extension/lib/stats.js';

const DAY = 864e5;
const now = new Date(2026, 11, 30, 12).getTime();
const ago = (days, remembered = true) => ({ at: now - days * DAY, remembered });
const word = (name, answers = [], more = {}) =>
  ({ word: name, zh: '', exams: '', status: 'learning', savedAt: now - 40 * DAY, review: { step: 1, due: dayOf(now, 1), answers }, ...more });

test('each day has its answers and its new words, up to today', () => {
  const rows = perDay([word('a', [ago(8), ago(1, false), ago(0)]), word('b', [ago(1)], { savedAt: now })], 7, now);
  assert.equal(rows.length, 7);
  assert.deepEqual(rows.at(-1), { day: '2026-12-30', answers: 1, remembered: 1, saved: 1 });
  assert.deepEqual(rows.at(-2), { day: '2026-12-29', answers: 2, remembered: 1, saved: 0 });
  assert.deepEqual(totals(rows), { answers: 3, saved: 1, days: 2, recall: 67 });
});

test('without answers there is no share of remembered words', () => {
  assert.equal(totals(perDay([word('a')], 30, now)).recall, null);
});

test('today does not break a streak before it is over, but a missed day does', () => {
  assert.equal(streak([word('a', [ago(2), ago(1)])], now), 2);
  assert.equal(streak([word('a', [ago(2)]), word('b', [ago(1), ago(0)])], now), 3);
  assert.equal(streak([word('a', [ago(3), ago(2)])], now), 0);
  assert.equal(streak([], now), 0);
});

test('the coming week counts overdue words today, and no learned words', () => {
  const due = (days, more) => word('x', [], { review: { step: 1, due: dayOf(now, days), answers: [] }, ...more });
  const rows = forecast([due(-3), due(0), due(2), due(7), due(2, { status: 'known' })], 7, now);
  assert.deepEqual(rows.map((r) => r.words), [2, 0, 1, 0, 0, 0, 0]);
});

test('every word is in exactly one stage', () => {
  const at = (step, status = 'learning') => word('x', [], { status, review: { step, due: '', answers: [] } });
  const { review, ...old } = word('old');
  const list = [old, at(0), at(1), at(3), at(5), at(5, 'known')];
  const rows = stages(list);
  assert.deepEqual(rows.map((r) => r.words), [2, 1, 0, 1, 0, 1, 1]);
  assert.equal(rows.at(-1).label, '已學會');
});

test('the hardest words are those forgotten most often in the period', () => {
  const list = [word('a', [ago(1, false)]), word('b', [ago(1, false), ago(2, false)]), word('c', [ago(50, false)]), word('d', [ago(1)])];
  assert.deepEqual(hardest(list, 5, 30, now).map(({ record, times }) => [record.word, times]), [['b', 2], ['a', 1]]);
  assert.equal(hardest(list, 1, 30, now).length, 1);
});
