import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bundledEnglish, lookupLocal, lookupOnline, normalize, parseEnglish, parseExamples } from '../extension/lib/dictionary.js';
import { examTags, examsOf } from '../extension/lib/exams.js';
import { retag, toEntry } from '../extension/lib/migrate.js';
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
  const csv = toCsv([{ word: 'a', phonetic: '', zh: '一"', exams: 'tbi', status: 'learning', contexts: [{ sentence: '=1+1', url: 'https://x' }] }]);
  assert.ok(csv.includes('"一"""') && csv.includes(`"'=1+1"`) && csv.includes('"TOEIC TOEFL IELTS"'));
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

test('IELTS words are tagged, also when they are on several lists', async () => {
  assert.deepEqual([...(await lookupLocal('mitigate', shard)).exams].sort(), ['i', 't']);
  assert.match((await lookupLocal('invoices', shard)).exams, /b.*i/);
});

test('every tag of a word is shown, and the current mode comes first', () => {
  assert.deepEqual(examTags('tbi', 'i').map((t) => [t.label, t.current]), [['雅思', true], ['多益', false], ['托福', false]]);
  assert.ok(examTags('tb', '').every((t) => !t.current));
  assert.ok(examTags('t', 'b').length === 1, 'a word outside the mode keeps its tags');
  assert.deepEqual(examTags('', 'b'), []);
});

test('only supported exams are offered', () => {
  assert.deepEqual(examsOf('en').map((e) => e.name), ['TOEIC', 'TOEFL', 'IELTS']);
});

test('words from v0.1.0 become English entries with everything they had', () => {
  const old = { word: 'mitigate', zh: '減輕', exams: 't', status: 'known', savedAt: 5, contexts: [{ sentence: 'a' }], online: null };
  assert.deepEqual(toEntry(old), { ...old, lang: 'en' });
});

test('words from v0.1.0 get the exam tags added since', async () => {
  const records = [{ word: 'mitigate', exams: 't' }, { word: 'constructor', exams: '' }];
  const changed = await retag(records, (w) => lookupLocal(w, shard));
  assert.deepEqual(changed.map((c) => c.word), ['mitigate']);
  assert.match(changed[0].exams, /i/);
});

test('exam words have bundled English definitions, so the web dictionary is not asked', async () => {
  const load = async (letter) => JSON.parse(await readFile(new URL(`../extension/data/english/${letter}.json`, import.meta.url), 'utf8'));
  const shard = async (letter) => JSON.parse(await readFile(new URL(`../extension/data/${letter}.json`, import.meta.url), 'utf8'));
  const bundled = (entry) => bundledEnglish(entry, load);
  // One word each of TOEIC, TOEFL and IELTS, without a network.
  const offline = async () => { throw new Error('offline'); };
  for (const [word, code] of [['invoice', 'b'], ['negotiate', 't'], ['accommodate', 'i']]) {
    const entry = await lookupLocal(word, shard);
    assert.ok(entry.exams.includes(code) && entry.zh, word);
    const { english, all } = lookupOnline(entry, offline, bundled);
    assert.ok((await english).meanings[0].definitions[0].text, word);
    const result = await all;
    assert.ok(result.english.meanings.length && !result.complete, 'examples are tried again later');
  }
  const asked = [];
  const fetcher = async (url) => { asked.push(new URL(url).host); return Response.json({ data: [] }); };
  await lookupOnline({ word: 'invoices', lemma: 'invoice', zh: '' }, fetcher, bundled).all;
  assert.ok(!asked.includes('api.dictionaryapi.dev'));
  await lookupOnline({ word: 'whereas', lemma: '', zh: '' }, async (url) => { asked.push(new URL(url).host); return Response.json([]); }, bundled).all;
  assert.ok(asked.includes('api.dictionaryapi.dev'), 'other words still use it');
});

test('at least 98% of the exam words have an English definition', async () => {
  let words = 0;
  let defined = 0;
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    const read = async (path) => JSON.parse(await readFile(new URL(`../extension/data/${path}.json`, import.meta.url), 'utf8'));
    const [shard, english] = await Promise.all([read(letter), read(`english/${letter}`)]);
    const exam = Object.keys(shard).filter((word) => shard[word][4]);
    words += exam.length;
    defined += exam.filter((word) => Object.hasOwn(english, word)).length;
  }
  assert.ok(defined / words >= 0.98, `${defined} of ${words}`);
});
