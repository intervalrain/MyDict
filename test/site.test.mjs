import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pages } from '../scripts/build-site.mjs';
import { STYLES } from '../extension/lib/styles.js';

const url = (path) => new URL(`../${path}`, import.meta.url);
const html = readFileSync(url('site/index.html'), 'utf8');
const files = { 'index.html': html, ...pages() };

test('the website is static: no scripts, forms or files from elsewhere', () => {
  for (const [name, text] of Object.entries(files).filter(([file]) => file.endsWith('.html'))) {
    assert.doesNotMatch(text, /<script|<form|<iframe|<[^>]+\son\w+=|style="/i, name);
    for (const [, path] of text.matchAll(/<(?:img|link)[^>]*(?:src|href)="([^"]+)"/g)) assert.ok(!/^https?:/.test(path) && existsSync(url(`site/${path}`)), path);
    for (const [, path, id] of text.matchAll(/href="(?!https:|#)([^"#]+)(?:#([^"]+))?"/g)) {
      assert.ok(existsSync(url(`site/${path}`)), `${name}: ${path}`);
      if (id) assert.ok(html.includes(`id="${id}"`), `${name}: ${id}`);
    }
  }
  assert.deepEqual(readdirSync(url('site')).filter((f) => !f.startsWith('.')).sort(), ['img', 'site.css', 'vercel.json', ...Object.keys(files)].sort());
  assert.ok(existsSync(url('site/img/og.png')));
});

test('the pages say the same as the documents: run node scripts/build-site.mjs', () => {
  for (const [name, text] of Object.entries(pages())) {
    assert.equal(readFileSync(url(`site/${name}`), 'utf8'), text, name);
    assert.doesNotMatch(text.replace(/<title>.*/, ''), /<p>#|\]\(|<p>- |undefined/, name);
  }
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
