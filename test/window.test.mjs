import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keepInside, tabFor } from '../extension/lib/window.js';

const box = { left: 150, top: 100, width: 500, height: 400 };
const page = { width: 800, height: 600 };

test('the settings window moves, and stops at the edges of the page', () => {
  assert.deepEqual(keepInside({ x: 40, y: -30 }, box, page), { x: 40, y: -30 });
  assert.deepEqual(keepInside({ x: 9999, y: 9999 }, box, page), { x: 142, y: 92 });
  assert.deepEqual(keepInside({ x: -9999, y: -9999 }, box, page), { x: -142, y: -92 });
});

test('a window that is larger than the page keeps its top left corner in view', () => {
  assert.deepEqual(keepInside({ x: 50, y: 50 }, { left: 8, top: 8, width: 900, height: 900 }, page), { x: 0, y: 0 });
});

test('the arrow keys, Home and End choose a tab', () => {
  assert.equal(tabFor('ArrowRight', 0, 4), 1);
  assert.equal(tabFor('ArrowRight', 3, 4), 0);
  assert.equal(tabFor('ArrowLeft', 0, 4), 3);
  assert.equal(tabFor('Home', 2, 4), 0);
  assert.equal(tabFor('End', 1, 4), 3);
  assert.equal(tabFor('a', 1, 4), -1);
});

test('every tab of the settings has its panel, and every panel its tab', () => {
  const html = readFileSync(new URL('../extension/library.html', import.meta.url), 'utf8');
  const tabs = [...html.matchAll(/role="tab" id="tab-(\w+)" aria-controls="panel-(\w+)"/g)].map((m) => { assert.equal(m[1], m[2]); return m[1]; });
  assert.deepEqual(tabs, ['learn', 'card', 'look', 'backup']);
  assert.deepEqual([...html.matchAll(/role="tabpanel" id="panel-(\w+)" aria-labelledby="tab-(\w+)"/g)].map((m) => m[1] === m[2] && m[1]), tabs);
});
