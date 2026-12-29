import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { koreanExamples, koreanUsage, lookupKorean, shardOf } from '../extension/lib/korean.js';
import { detect, soundOf } from '../extension/lib/languages.js';
import { highlight } from '../extension/lib/highlight.js';

const folder = new URL('../extension/data/ko/', import.meta.url);
const files = new Map();
const load = async (name) => {
  if (!files.has(name)) files.set(name, JSON.parse(await readFile(new URL(`${name}.json`, folder), 'utf8')));
  return files.get(name);
};
const look = (text, exact) => lookupKorean(text, load, exact);

test('the language follows from the script', () => {
  assert.equal(detect('학교에서'), 'ko');
  assert.equal(detect('invoice'), 'en');
});

test('a noun is found under its particles', async () => {
  const cases = { 학교에서: '학교', 사람들이: '사람', 친구한테서: '친구', 의사입니다: '의사', 회사원이에요: '회사원', 우리는: '우리', 책을: '책', 집은: '집', 친구다: '친구', 나는: '나', 저는: '저' };
  for (const [form, word] of Object.entries(cases)) assert.equal((await look(form)).word, word, form);
});

test('a verb or an adjective is found from its forms, also irregular ones', async () => {
  const cases = {
    먹었습니다: '먹다', 먹은: '먹다', 좋은: '좋다', 읽을: '읽다', 갔어요: '가다', 공부해요: '공부하다', 좋아합니다: '좋아하다', 기다렸다: '기다리다', 가리켰다: '가리키다', 됐어요: '되다', 볼게요: '보다',
    도와요: '돕다', 추워서: '춥다', 가까운: '가깝다', 들었어요: '듣다', 걸었다: '걷다', 몰라요: '모르다', 써요: '쓰다', 바빠요: '바쁘다', 빨간: '빨갛다', 예쁜: '예쁘다',
  };
  for (const [form, word] of Object.entries(cases)) {
    const found = await look(form);
    assert.ok([found.word, ...found.others].includes(word), `${form}: ${found.word} ${found.others}`);
  }
  assert.deepEqual([(await look('도와요')).word, (await look('도와요')).others], ['돕다', []]);
});

test('a form of several words offers the others, and a saved word is found as it is', async () => {
  const form = await look('사는');
  assert.ok(['사다', '살다'].every((w) => [form.word, ...form.others].includes(w)));
  assert.equal((await look('살다', true)).word, '살다');
  assert.deepEqual((await look('살다', true)).others, []);
});

test('an unknown word has an empty entry, and other text is none', async () => {
  assert.deepEqual([(await look('뷁뷁')).word, (await look('뷁뷁')).zh], ['뷁뷁', '']);
  for (const text of ['invoice', '', '학교 가다', 'ㅋㅋ', '<b>']) assert.equal(await look(text), null, text);
});

test('an entry has the meaning, the sound, the level, the patterns and examples', async () => {
  const help = await look('돕다', true);
  assert.match(help.zh, /^動 幫/);
  assert.deepEqual([help.exams, help.phonetic], ['1', '돕따']);
  assert.equal((await koreanUsage(help, load))[0].pattern, 'N이/가 N을/를 돕다');
  assert.ok((await koreanExamples('돕다', load)).length > 0);
  const school = await look('학교', true);
  assert.equal(soundOf({ ...school, lang: 'ko' }), '[학꾜]　漢字 學校');
  assert.equal(soundOf({ lang: 'en', phonetic: 'x' }), '/x/');
  assert.equal(soundOf({ lang: 'ko', phonetic: '', origin: 'computer' }), '外來語 computer');
});

test('a word is marked in its sentence, whatever its form', async () => {
  const parts = await highlight('친구가 나를 도와요.', '돕다', look);
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ['도와요']);
});

test('the bundled files are complete', async () => {
  let words = 0;
  for (const file of await readdir(folder)) {
    const name = file.replace('.json', '');
    if (name === 'bases') continue;
    for (const [word, row] of Object.entries(await load(name))) {
      words += 1;
      assert.equal(String(shardOf(word)), name, word);
      const [sound, level, origin, meanings, patterns, examples] = row;
      assert.ok([sound, origin].every((x) => typeof x === 'string') && ['', '1', '2', '3'].includes(level) && row.length === 6, word);
      assert.ok(meanings.length && meanings.flat().every(Boolean), word);
      assert.ok(patterns.every(([p, m]) => p.includes(word) && m && !/\d/.test(p)) && examples.every(Boolean), `${word} ${patterns}`);
    }
  }
  assert.ok(words > 44000);
  for (const [base, verbs] of Object.entries(await load('bases'))) {
    assert.match(base, /^[AB][가-힣]+$/);
    for (const verb of verbs) assert.ok(Object.hasOwn(await load(shardOf(verb)), verb), verb);
  }
});
