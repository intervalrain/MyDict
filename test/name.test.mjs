import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

test('users see one name everywhere', () => {
  assert.equal(JSON.parse(read('extension/manifest.json')).name, 'VocabMon 單字盟');
  const files = readdirSync(new URL('extension/', root)).filter((f) => /\.(js|html|json)$/.test(f));
  for (const file of files) assert.doesNotMatch(read(`extension/${file}`), /MyDict/i, file);
});

test('the database keeps its first name, or saved words would be lost', () => {
  assert.match(read('extension/lib/db.js'), /indexedDB\.open\('mydict',/);
});

test('every icon has the size that the manifest says', () => {
  for (const [size, file] of Object.entries(JSON.parse(read('extension/manifest.json')).icons)) {
    const png = readFileSync(new URL(`extension/${file}`, root));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], file);
  }
});
