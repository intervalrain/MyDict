import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, mergeEntry, readBackup } from '../extension/lib/backup.js';
import { answer, saveWord } from '../extension/lib/schedule.js';

const day = (n) => new Date(2026, 11, n, 12).getTime();
const entry = { word: 'invoice', phonetic: 'x', zh: '發票', lemma: '', exams: 'b' };
const seen = (sentence, at) => ({ sentence, url: 'https://example.com', title: 'T', at });
const word = (sentence, at) => ({ ...saveWord(undefined, entry, seen(sentence, at), at), lang: 'en' });
const online = { english: null, examples: [{ en: 'An invoice.', zh: '發票。', source: 'https://tatoeba.org' }], complete: true };

test('a backup holds words, sentences, schedule, answers and settings', () => {
  const mine = { ...answer(word('One.', day(1)), true, day(2)), online };
  const { entries, settings, savedAt } = readBackup(makeBackup([mine], { exam: 'b', look: { style: 'animals' }, limit: 50, trigger: 'alt', offSites: ['example.com'] }, day(3)));
  assert.deepEqual(entries, [mine]);
  assert.deepEqual(settings, { exam: 'b', look: { style: 'animals' }, limit: 50, trigger: 'alt', offSites: ['example.com'] });
  assert.equal(savedAt, day(3));
});

test('a backup of v0.18 to v0.20 with answers to grammar questions can be restored, without them', () => {
  const grammar = { 'pos-01': { status: 'learning', review: { step: 1, due: '2026-12-30', answers: [{ at: day(1), remembered: false }] } } };
  const mine = { ...word('One.', day(1)), online: null };
  const { entries, settings } = readBackup(makeBackup([mine], { exam: 'b', grammar }, day(2)));
  assert.deepEqual(entries, [mine]);
  assert.equal(settings.exam, 'b');
  assert.ok(!('grammar' in settings));
});

test('a file that is not a valid backup is refused with a reason', () => {
  const change = (more) => makeBackup([{ ...word('One.', day(1)), ...more }], {}, day(1));
  assert.throws(() => readBackup('word,zh\ninvoice,發票'), /不是備份檔/);
  assert.throws(() => readBackup(change().slice(0, -20)), /已損壞/);
  assert.throws(() => readBackup('[]'), /不是 VocabMon/);
  assert.throws(() => readBackup('null'), /不是 VocabMon/);
  assert.throws(() => readBackup(change().replace('"format":1', '"format":3')), /較新的版本/);
  for (const bad of [{ word: 7 }, { word: '' }, { contexts: null }, { contexts: [null] }, { status: 'x' }, { zh: undefined }, { lang: 'ja' }, { savedAt: 'x' }, { review: { step: -1, due: '', answers: [] } }, { review: { step: 1, due: 'soon', answers: [] } }]) {
    assert.throws(() => readBackup(change(bad)), /內容不完整/, JSON.stringify(bad));
  }
});

test('a backup holds every language, and an older version asks for an update instead of losing words', () => {
  const korean = { ...word('저는 학교에 가요.', day(1)), lang: 'ko', word: '학교', origin: '學校', exams: '1', online: null };
  const mine = { ...word('One.', day(1)), online: null };
  const text = makeBackup([mine, korean], { exam: 'b', 'exam-ko': '2' }, day(2));
  assert.equal(JSON.parse(text).format, 2);
  assert.equal(JSON.parse(makeBackup([mine], {}, day(2))).format, 1, 'with English only, older versions can read it');
  const { entries, settings } = readBackup(text);
  assert.deepEqual(entries, [mine, korean]);
  assert.deepEqual([settings.exam, settings['exam-ko']], ['b', '2']);
  assert.ok(!('exam-ko' in readBackup(makeBackup([mine], { 'exam-ko': 'b' }, day(2))).settings), 'TOEIC is no Korean level');
  assert.throws(() => readBackup(makeBackup([{ ...korean, word: 'school' }], {}, day(2))), /內容不完整/);
});

test('a damaged web answer is dropped, because it can be fetched again', () => {
  const read = (value) => readBackup(makeBackup([{ ...word('One.', day(1)), online: value }], {}, day(1))).entries[0].online;
  assert.deepEqual(read(online), online);
  assert.equal(read({ examples: 'x' }), null);
  assert.equal(read({ english: { meanings: [{}] }, examples: [] }), null);
});

test('a word in both places keeps all sentences once and the most recent schedule', () => {
  const mine = answer(word('Mine.', day(3)), false, day(4));
  const theirs = answer(answer(word('Theirs.', day(1)), true, day(2)), true, day(5));
  const merged = mergeEntry(mine, theirs);
  assert.deepEqual(merged.contexts.map((c) => c.sentence), ['Mine.', 'Theirs.'], 'newest first');
  assert.equal(merged.review.due, theirs.review.due);
  assert.equal(merged.review.step, theirs.review.step);
  assert.deepEqual(merged.review.answers.map((a) => a.at), [day(2), day(4), day(5)]);
  assert.equal(merged.savedAt, day(1));
  assert.deepEqual(mergeEntry(merged, theirs), merged, 'restoring twice changes nothing');
  assert.equal(mergeEntry(theirs, mine).review.due, theirs.review.due, 'the order does not matter');
});

test('a new word is added as it is, and an older backup does not undo later work', () => {
  const old = word('One.', day(1));
  assert.equal(mergeEntry(undefined, old), old);
  const later = answer(old, true, day(2));
  assert.deepEqual(mergeEntry(later, old), later);
});
