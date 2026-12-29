import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const manifest = JSON.parse(read('extension/manifest.json'));
const listing = read('store/listing.md').toString();

test('the store listing gives a reason for exactly the permissions of the manifest', () => {
  const rows = [...listing.matchAll(/^\| `([^`]+)` \| .{20,} \|$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(rows, [...manifest.permissions, ...manifest.host_permissions].sort());
  for (const match of manifest.content_scripts[0].matches) assert.ok(listing.includes(`\`${match}\``), match);
});

test('every permission is used', () => {
  const code = ['background.js', 'offscreen.js', 'lib/dictionary.js'].map((f) => read(`extension/${f}`)).join('\n');
  // unlimitedStorage has no code: it changes how the browser treats the database.
  const uses = { alarms: 'chrome.alarms.', offscreen: 'chrome.offscreen.', tts: 'chrome.tts.', unlimitedStorage: '' };
  for (const name of manifest.permissions) assert.ok(name in uses && code.includes(uses[name]), name);
  for (const host of manifest.host_permissions) assert.ok(code.includes(host.replace('*', '')), host);
});

test('the texts and pictures have the sizes that the store asks for', () => {
  assert.ok(manifest.description.length <= 132);
  assert.ok(manifest.name.length <= 75);
  const size = (path) => { const png = read(path); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };
  for (let i = 1; i <= 5; i += 1) {
    assert.deepEqual(size(`store/screenshot-${i}.png`), [1280, 800]);
    assert.equal(read(`store/screenshot-${i}.png`)[25], 2, 'the store takes no transparency');
    assert.match(listing, new RegExp(`^${i}\\. \`screenshot-${i}\\.png\`: .+`, 'm'));
  }
  for (const language of ['Korean', 'Japanese']) assert.match(listing, new RegExp(`screenshot-\\d\\.png\`: .*${language}`));
  assert.deepEqual(size('store/tile.png'), [440, 280]);
});
