import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { STYLES } from '../extension/lib/styles.js';

const url = (path) => new URL(`../${path}`, import.meta.url);
const html = readFileSync(url('site/index.html'), 'utf8');

test('the website is static: no scripts, forms or files from elsewhere', () => {
  assert.doesNotMatch(html, /<script|<form|<iframe|\son\w+=|style="/i);
  for (const [, path] of html.matchAll(/<(?:img|link)[^>]*(?:src|href)="([^"]+)"/g)) assert.ok(!/^https?:/.test(path) && existsSync(url(`site/${path}`)), path);
  assert.deepEqual(readdirSync(url('site')).filter((f) => !f.startsWith('.')).sort(), ['img', 'index.html', 'site.css', 'vercel.json']);
  assert.ok(existsSync(url('site/img/og.png')));
});

test('the links inside the page lead somewhere', () => {
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the website shows every style, with its picture', () => {
  for (const { id, label } of STYLES) {
    assert.ok(html.includes(`<li><img src="img/${id}.svg" alt="" loading="lazy">${label}</li>`), id);
    assert.equal(readFileSync(url(`site/img/${id}.svg`), 'utf8'), readFileSync(url(`extension/styles/${id}/ready.svg`), 'utf8'), id);
  }
});

test('the extension has nothing to do with the website', () => {
  assert.ok(!('externally_connectable' in JSON.parse(readFileSync(url('extension/manifest.json')))));
  for (const file of ['background.js', 'content.js', 'library.js', 'quiz.js']) assert.ok(!readFileSync(url(`extension/${file}`), 'utf8').includes('vercel.app'), file);
});
