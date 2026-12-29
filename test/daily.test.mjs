import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailySentence, wordsIn } from '../extension/lib/daily.js';
import { LANGUAGES, detect } from '../extension/lib/languages.js';
import { lookupLocal } from '../extension/lib/dictionary.js';
import { japaneseParts } from '../extension/lib/japanese.js';
import { lookupKorean } from '../extension/lib/korean.js';

const files = {};
const json = (path) => (files[path] ??= JSON.parse(readFileSync(new URL(`../extension/data/${path}.json`, import.meta.url), 'utf8')));
const daily = json('daily');

test('a day has one sentence, the next day another, and the list starts again', () => {
  const { en } = daily;
  assert.deepEqual(dailySentence(en, '2026-12-30'), dailySentence(en, '2026-12-30'));
  const texts = Array.from({ length: en.length }, (_, i) => dailySentence(en, new Date(Date.UTC(2027, 1, 20 + i)).toISOString().slice(0, 10)).text);
  assert.equal(new Set(texts).size, en.length);
  assert.match(dailySentence(en, '2027-01-01').source, /^https:\/\/tatoeba\.org\/sentences\/show\/\d+$/);
});

test('a sentence is split into words, and nothing of it is lost', () => {
  const words = (s) => wordsIn(s).filter((p) => p.word).map((p) => p.text);
  assert.deepEqual(words("I don't know, either."), ['I', "don't", 'know', 'either']);
  assert.deepEqual(words('저는 학교에 가요.'), ['저는', '학교에', '가요']);
  for (const [, text] of [...daily.en, ...daily.ko]) assert.equal(wordsIn(text).map((p) => p.text).join(''), text);
});

test('every sentence is complete, and its word stands in it and has a meaning', async () => {
  assert.deepEqual(Object.keys(daily), LANGUAGES.map((l) => l.code));
  for (const [lang, list] of Object.entries(daily)) {
    assert.ok(list.length > 120, lang);
    assert.equal(new Set(list.map(([id]) => id)).size, list.length, lang);
    for (const [id, text, zh, word] of list) {
      assert.ok(Number.isInteger(id) && /[\u4e00-\u9fff]/.test(zh), text);
      assert.equal(detect(text), lang);
      if (lang === 'ja') {
        const parts = await japaneseParts(text, async (n) => json(`ja/${n}`));
        assert.equal(parts.map((p) => p.text).join(''), text);
        assert.ok(parts.some((p) => p.text === word && p.words.length), `${word}: ${text}`);
        continue;
      }
      assert.ok(wordsIn(text).some((p) => p.text.toLowerCase() === word), `${word}: ${text}`);
      const entry = lang === 'ko' ? await lookupKorean(word, async (n) => json(`ko/${n}`)) : await lookupLocal(word, async (l) => json(l));
      assert.ok(entry.zh, word);
    }
  }
});
