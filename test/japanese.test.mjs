import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { japaneseExamples, japaneseParts, japaneseUsage, lookupJapanese, shardOf } from '../extension/lib/japanese.js';
import { detect, languageOf, soundOf } from '../extension/lib/languages.js';

const folder = new URL('../extension/data/ja/', import.meta.url);
const files = new Map();
const load = async (name) => {
  if (!files.has(name)) files.set(name, JSON.parse(await readFile(new URL(`${name}.json`, folder), 'utf8')));
  return files.get(name);
};
const look = (text, before = '') => lookupJapanese(text, load, false, before);
const finds = async (cases) => {
  for (const [form, word] of Object.entries(cases)) assert.equal((await look(form)).word, word, form);
};

test('the language follows from the script', () => {
  for (const text of ['食べる', 'きれい', 'テレビ', '学校']) assert.equal(detect(text), 'ja', text);
  assert.deepEqual([detect('학교'), detect('invoice')], ['ko', 'en']);
});

test('a verb is found from its forms', () => finds({
  食べました: '食べる', 食べられなかった: '食べる', 食べれば: '食べる', 見ません: '見る', います: 'いる', いない: 'いる',
  書かない: '書く', 書いて: '書く', 書けば: '書く', 書こう: '書く', 急いで: '急ぐ', 読んだ: '読む', 遊んで: '遊ぶ', 死んだ: '死ぬ', 待って: '待つ', 買った: '買う', 話した: '話す',
  帰りました: '帰る', 行って: '行く', 行かなければ: '行く', 飲みたい: '飲む', 思い出した: '思い出す',
  した: 'する', しなさい: 'する', 来なかった: '来る', きました: '来る',
}));

test('an adjective and a noun are found with what follows them', () => finds({
  高かった: '高い', 新しく: '新しい', なかった: 'ない', きれいな: '綺麗', 静かに: '静か', 学校で: '学校', 勉強しています: '勉強', 日本人です: '日本人', 上手です: '上手', だろう: 'だ',
}));

test('a particle is not taken for a part of the next word', () => finds({ はかに: 'は', になった: 'に', から来た: 'から', が好き: 'が' }));

test('common phrases are split where their words are', async () => {
  const split = async (s) => (await japaneseParts(s, load)).map((p) => p.text).join('|');
  assert.match(await split('彼を信用してはいけない。'), /して\|は\|いけない/);
  assert.match(await split('お住まいなんですか？'), /なん\|です\|か/);
  assert.match(await split('仕方を知ってますか。'), /知ってます\|か/);
  assert.match(await split('今日は忙しい。'), /^今日\|は\|忙しい/);
});

test('a click on the ending finds the word, too', async () => {
  for (const [before, text, word] of [['食べ', 'ました', '食べる'], ['食べまし', 'た', '食べる'], ['食べられ', 'ない', '食べる'], ['私は高かっ', 'た', '高い'], ['学校', 'は', 'は'], ['本が', 'ない', 'ない']]) {
    assert.equal((await look(text, before)).word, word, `${before}|${text}`);
  }
});

test('a text of several words offers the others, and a saved word is found as it is', async () => {
  const nose = await look('はな');
  assert.ok(['花', '鼻'].every((w) => [nose.word, ...nose.others].includes(w)));
  assert.equal((await look('あめ')).word, '雨');
  assert.deepEqual([(await lookupJapanese('鼻', load, true)).word, (await lookupJapanese('鼻', load, true)).others], ['鼻', []]);
});

test('an unknown word has an empty entry, and other text is none', async () => {
  assert.deepEqual([(await look('鑿')).word, (await look('鑿')).zh], ['鑿', '']);
  for (const text of ['invoice', '', '食べ る', '<b>', '학교']) assert.equal(await look(text), null, text);
});

test('an entry has the reading, the meaning, the level, patterns and examples', async () => {
  const entry = await look('慣れました');
  assert.deepEqual([entry.exams, soundOf({ ...entry, lang: 'ja' }), entry.zh], ['4', 'なれる', '動 習慣，適應']);
  assert.equal((await japaneseUsage(entry, load))[0].pattern, '～に慣れる');
  const [example] = await japaneseExamples('慣れる', load);
  assert.ok(example.en.includes('慣れ') && example.zh && example.source.startsWith('https://tatoeba.org/sentences/show/'));
});

test('a word is found in its sentence, whatever its form', async () => {
  const parts = await japaneseParts('昨日、友達と昼ご飯を食べました。', load);
  assert.equal(parts.map((p) => p.text).join(''), '昨日、友達と昼ご飯を食べました。');
  assert.deepEqual(parts.filter((p) => p.words.includes('食べる')).map((p) => p.text), ['食べました']);
});

test('the bundled files are complete, and every graded word has Chinese', async () => {
  let words = 0;
  const levels = new Map();
  for (const file of await readdir(folder)) {
    const name = Number(file.replace('.json', ''));
    const [rows, others] = await load(name);
    for (const [word, row] of Object.entries(rows)) {
      words += 1;
      const [reading, level, , meanings, patterns, examples, cls] = row;
      assert.equal(shardOf(word), name, word);
      assert.ok(languageOf('ja').word.test(word) && languageOf('ja').word.test(reading.replaceAll('・', '') || word), word);
      assert.ok(/^[1-5]?$/.test(level) && /^[15ksiv]*$/.test(cls) && row.length === 7, word);
      assert.ok(meanings.length && meanings.flat().every(Boolean), word);
      if (level) assert.match(meanings[0][1], /[㐀-鿿]/, word);
      assert.ok(patterns.every(([p, m]) => p.startsWith('～') && p.includes(word) && m), word);
      // OpenCC's words for software are wrong in everyday sentences.
      assert.doesNotMatch(JSON.stringify([meanings, examples.map((e) => e[1])]), /擴充套件|[發說]明瞭|型別/, word);
      assert.ok(examples.every(([ja, zh, id]) => ja && zh && /^\d+$/.test(id)), word);
      assert.ok(!['が', 'を'].every((x) => patterns.some(([p]) => p[1] === x)), word);
      levels.set(level, (levels.get(level) ?? 0) + 1);
    }
    for (const [form, mains] of Object.entries(others)) {
      assert.equal(shardOf(form), name, form);
      for (const [main] of mains) assert.ok(Object.hasOwn((await load(shardOf(main)))[0], main), `${form} ${main}`);
    }
  }
  assert.ok(words > 20000 && ['5', '4', '3', '2', '1'].every((l) => levels.get(l) > 500), `${words}`);
});
