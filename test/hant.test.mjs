import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { converter, needsHant, withHant } from '../extension/lib/hant.js';

const toHant = converter(JSON.parse(readFileSync(new URL('../extension/data/hant.json', import.meta.url), 'utf8')));

test('Simplified Chinese becomes Traditional Chinese as used in Taiwan', () => {
  assert.equal(toHant('能借给我你的刀吗？'), '能借給我你的刀嗎？');
  assert.equal(toHant('万一船运迟了，我们有特别的迟到保险。'), '萬一船運遲了，我們有特別的遲到保險。');
  // One simplified character, several traditional ones.
  assert.equal(toHant('他的头发很干净，她发现面条在后面。'), '他的頭髮很乾淨，她發現麵條在後面。');
  assert.equal(toHant('这个软件支持打印。'), '這個軟體支持列印。');
  assert.equal(toHant('我等着出租车。'), '我等著計程車。');
  assert.equal(toHant('填写注册表格'), '填寫註冊表格');
  for (const [from, to] of [['好消息', '好消息'], ['请给我菜单', '請給我菜單'], ['他打破了窗口', '他打破了窗口'], ['签署文件', '簽署文件'], ['结婚对象', '結婚對象']]) {
    assert.equal(toHant(from), to, 'an everyday word, not the computer term');
  }
  // Words of Taiwan are not looked for across two words, and no character gets lost.
  assert.equal(toHant('他打开了信封，很是宏大。'), '他打開了信封，很是宏大。');
  assert.equal(toHant('Tom 说：“OK” 😀'), 'Tom 說：“OK” 😀');
  assert.equal(toHant(''), '');
});

test('only Simplified translations are converted, and nothing is loaded without one', async () => {
  const hant = { en: 'Tom borrowed Mary\'s car.', zh: '湯姆借了瑪莉的車。', script: 'Hant' };
  const none = { en: 'Hello.', zh: '' };
  const online = { english: null, complete: true, examples: [hant, { en: 'x', zh: '谢谢', script: 'Hans' }, none] };
  const result = await withHant(online, async () => toHant);
  assert.deepEqual(result, { ...online, examples: [hant, { en: 'x', zh: '謝謝', script: 'Hant' }, none] });
  assert.equal(needsHant(result), false);
  const fail = () => assert.fail('loaded');
  assert.equal(await withHant(result, fail), result);
  assert.equal(await withHant(undefined, fail), undefined, 'a word whose web answer has not arrived');
});
