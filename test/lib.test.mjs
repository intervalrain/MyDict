import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lookupLocal, lookupOnline, normalize, parseEnglish, parseExamples } from '../extension/lib/dictionary.js';
import { toCsv } from '../extension/lib/csv.js';

const shard = async (l) => JSON.parse(await readFile(new URL(`../extension/data/${l}.json`, import.meta.url)));
const online = (entry, fetcher) => lookupOnline(entry, fetcher).all;
const reply = (status, body) => ({ status, ok: status < 400, json: async () => body });

test('normalize rejects anything that is not an English word', () => {
  assert.equal(normalize(' Don’t '), "don't");
  for (const bad of ['', '你好', '123', '../x']) assert.equal(normalize(bad), null);
});

test('exam tags, inflections, possessives and unknown words', async () => {
  assert.match((await lookupLocal('invoice', shard)).exams, /b/);
  const plural = await lookupLocal('Invoices', shard);
  assert.equal(plural.lemma, 'invoice');
  assert.match(plural.exams, /b/);
  assert.equal((await lookupLocal('polish', shard)).word, 'polish');
  assert.equal((await lookupLocal("company's", shard)).word, 'company');
  assert.equal((await lookupLocal('constructor', shard)).word, 'constructor');
  assert.equal((await lookupLocal('zzzxq', shard)).zh, '');
});

test('online: 404 is a complete answer, a failure is not', async () => {
  const none = await online({ word: 'x', lemma: '', zh: '' }, async (u) => u.includes('tatoeba') ? reply(200, { data: [] }) : reply(404));
  assert.deepEqual(none, { english: null, examples: [], complete: true });
  const down = await online({ word: 'x', lemma: '', zh: '' }, async (u) => u.includes('tatoeba') ? reply(200, { data: [{ id: 1, text: 'Hi.' }] }) : reply(500));
  assert.equal(down.complete, false);
  assert.equal(down.examples[0].en, 'Hi.');
});

test('csv quotes text and defuses formulas', () => {
  const csv = toCsv([{ word: 'a', phonetic: '', zh: '一"', exams: 'tb', status: 'learning', contexts: [{ sentence: '=1+1', url: 'https://x' }] }]);
  assert.ok(csv.includes('"一"""') && csv.includes(`"'=1+1"`) && csv.includes('"TOEIC TOEFL"'));
});

test('definitions follow the part-of-speech order of the Chinese gloss', () => {
  const meanings = ['noun', 'verb'].map((partOfSpeech) => ({ partOfSpeech, definitions: [{ definition: 'd' }] }));
  assert.deepEqual(parseEnglish([{ meanings }], 'vt. 借\n[計] 借位').meanings.map((m) => m.pos), ['verb', 'noun']);
});

test('examples prefer direct Traditional Chinese translations', () => {
  const s = (id, script, is_direct = true) => ({ id, text: `${id}`, translations: script ? [{ text: script, script, is_direct }] : [] });
  const got = parseExamples({ data: [s(1), s(2, 'Hans'), s(3, 'Hant', false), s(4, 'Hant')] });
  assert.deepEqual(got.map((e) => [e.en, e.zh]), [['4', 'Hant'], ['2', 'Hans'], ['1', '']]);
});
