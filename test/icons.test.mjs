import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../extension/${path}`, import.meta.url), 'utf8');
const card = read('content.js');

test('the speaker is drawn, and is the same on the card, in the library and in the review', () => {
  const speaker = card.match(/speak: \{ solid: true, paths: \[(.+)\] \}/)[1];
  assert.ok(read('lib/dom.js').includes(`const SPEAKER = [${speaker}];`));
  for (const path of ['content.js', 'library.js', 'review.js']) assert.ok(!/🔊/u.test(read(path)), path);
  for (const path of ['library.js', 'review.js']) assert.ok(read(path).includes('speakButton('), path);
});

test('pronunciation, save and library are side by side, and every icon has a name', () => {
  assert.ok(card.includes('tools.prepend(speak, save, library)'));
  for (const name of ['speak', 'save', 'library']) assert.match(card, new RegExp(`setIcon\\(${name}, .+'\\)`), name);
  assert.ok(card.includes("button.setAttribute('aria-label', label)") && card.includes('button.title = label'));
});

test('the save icon does not have the color of its button', () => {
  assert.match(card, /\.save \{ background: var\(--accent\)/);
  assert.match(card, /\.icon\.save:enabled \{ color: var\(--bg\); \}/);
});
