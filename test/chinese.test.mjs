import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const meaning = (word) => JSON.parse(read(`extension/data/${word[0]}.json`))[word][2];
const korean = Array.from({ length: 19 }, (_, i) => read(`extension/data/ko/${i}.json`)).join('');

test('everyday meanings have everyday words', () => {
  assert.match(meaning('type'), /類型/);
  assert.match(meaning('menu'), /菜單/);
  assert.match(meaning('support'), /支持/);
  assert.match(meaning('cycle'), /循環/);
  assert.match(meaning('equipment'), /設備/);
  for (const word of ['window', 'wallpaper', 'document', 'soldier']) assert.doesNotMatch(meaning(word).replace(/^\[計\].*$/gm, ''), /視窗|桌布|檔案|計程車/, word);
  assert.doesNotMatch(korean, /型別|擴充套件|視窗|迴圈|釋出|區域性|說明瞭|發明瞭/);
});

test('computer terms are those of Taiwan', () => {
  assert.match(meaning('software'), /軟體/);
  assert.match(meaning('network'), /網路/);
  assert.match(meaning('mouse'), /滑鼠/);
  assert.match(meaning('program'), /程式/);
  assert.doesNotMatch(meaning('program'), /程式設計序/);
  assert.match(meaning('computer'), /電腦/);
  assert.match(meaning('calculator'), /計算機/);
  assert.match(meaning('printer'), /印表機/);
  assert.doesNotMatch(korean, /軟件|網絡|打印機|屏幕/);
});

test('each word of the list is there once, and has a replacement', () => {
  const rows = read('scripts/data/taiwan-words.txt').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));
  assert.equal(new Set(rows.map(([word]) => word)).size, rows.length);
  for (const [word, to, mark = 'computing'] of rows) assert.ok(word.length > 1 && to && mark === 'computing', word);
});
