import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { STYLES, cardVariables, lookOf, wordsOf } from '../extension/lib/styles.js';

const file = (path) => new URL(`../extension/${path}`, import.meta.url);
const css = (id) => readFileSync(file(`styles/${id}/style.css`), 'utf8');

function contrast(a, b) {
  const [x, y] = [a, b].map((hex) => {
    const [r, g, bl] = hex.match(/[0-9a-f]{2}/gi).map((h) => parseInt(h, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  }).sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** The value of a color variable for light (0) or dark (1). */
function color(text, name, scheme) {
  const value = text.match(new RegExp(`--${name}: (light-dark\\((#\\w{6}), (#\\w{6})\\)|#\\w{6});`));
  assert.ok(value, `--${name} is a color`);
  return value[2 + scheme] ?? value[1];
}

const PAIRS = [['text', 'page'], ['text', 'card'], ['text', 'soft'], ['text', 'mark'], ['muted', 'page'], ['muted', 'card'], ['muted', 'soft'],
  ['accent', 'card'], ['accent', 'soft'], ['on-accent', 'accent'], ['on-hero', 'hero'], ['on-action', 'action']];
const CARD_PAIRS = [['text', 'bg'], ['muted', 'bg'], ['accent', 'bg'], ['accent', 'soft']];

for (const { id, card } of STYLES) {
  test(`${id}: text can be read, in light and dark`, () => {
    for (const scheme of [0, 1]) {
      for (const [text, back] of PAIRS) {
        const ratio = contrast(color(css(id), text, scheme), color(css(id), back, scheme));
        assert.ok(ratio >= 4.5, `${text} on ${back}, ${scheme ? 'dark' : 'light'}: ${ratio.toFixed(2)}`);
      }
      for (const [text, back] of CARD_PAIRS) {
        const ratio = contrast(card[text][scheme], card[back][scheme]);
        assert.ok(ratio >= 4.5, `card: ${text} on ${back}, ${scheme ? 'dark' : 'light'}: ${ratio.toFixed(2)}`);
      }
    }
  });

  test(`${id}: has a picture for every mood, and loads nothing from the network`, () => {
    const text = css(id);
    for (const mood of ['ready', 'done', 'empty', 'remembered', 'forgotten']) {
      const url = text.match(new RegExp(`--mascot-${mood}: url\\(/(styles/${id}/[\\w-]+\\.svg)\\)`))?.[1];
      assert.ok(url && existsSync(file(url)), mood);
    }
    assert.doesNotMatch(text, /https?:|url\(['"]?\/\//);
    for (const [, path] of text.matchAll(/(?:url\(|@import ")\/([^)"]+)/g)) assert.ok(existsSync(file(path)), path);
  });
}

test('an unknown or missing look falls back to the simple style', () => {
  assert.deepEqual(lookOf(undefined), { style: 'simple', scheme: '' });
  assert.deepEqual(lookOf({ style: 'gone', scheme: 'pink' }), { style: 'simple', scheme: '' });
  assert.deepEqual(lookOf({ scheme: 'dark' }), { style: 'simple', scheme: 'dark' });
  assert.match(cardVariables(lookOf()), /--bg: light-dark\(#ffffff, #20253a\);.*--radius: 14px;/);
});

test('the animals style can be chosen, and moves only in ways that "reduce motion" stops', () => {
  assert.equal(lookOf({ style: 'animals' }).style, 'animals');
  assert.match(readFileSync(file('library.css'), 'utf8'), /prefers-reduced-motion: reduce\) \{\s*\*, ::before, ::after \{ animation: none !important; transition: none !important; \}/);
});

test('the handwritten fonts are bundled, small, and come with their licenses', () => {
  const rules = readFileSync(file('fonts/fonts.css'), 'utf8');
  for (const [, name] of rules.matchAll(/url\((.+?)\)/g)) assert.ok(statSync(file(`fonts/${name}`)).size < 2.5e6, name);
  assert.match(readFileSync(file('fonts/WENKAI-LICENSE.txt'), 'utf8'), /SIL Open Font License/i);
  assert.match(readFileSync(file('fonts/COMIC-MONO-LICENSE.txt'), 'utf8'), /MIT License/);
});

test('every style folder can be chosen in the settings', () => {
  assert.deepEqual(STYLES.map((s) => s.id).sort(), readdirSync(file('styles')).filter((name) => !name.startsWith('.')).sort());
  assert.equal(new Set(STYLES.map((s) => s.label)).size, STYLES.length, 'labels differ');
});

test('the hand-drawn, Taiwanese and Age of Sail styles use the handwritten, monospaced fonts', () => {
  for (const id of ['cat', 'cloud', 'bear', 'boba', 'voyage']) {
    assert.match(css(id), /^@import "\/fonts\/fonts\.css";/, id);
    assert.match(css(id), /--font: "Comic Mono", "WenKai Mono", monospace;/, id);
  }
});

test('the office style has no movement and neutral words, and every style has words for each mood', () => {
  assert.doesNotMatch(css('office'), /animation|@keyframes|transition/);
  assert.match(css('office'), /--turn: none;/);
  assert.equal(wordsOf('office').forgotten, '忘了，稍後再考一次');
  assert.notDeepEqual(wordsOf('office'), wordsOf('animals'));
  for (const { id } of STYLES) for (const mood of ['ready', 'remembered', 'forgotten']) assert.ok(wordsOf(id)[mood], `${id} ${mood}`);
});

test('Cyberpunk is dark in every setting, on the card too', () => {
  assert.doesNotMatch(css('cyber'), /light-dark/);
  assert.match(css('cyber'), /:root:root:root \{ color-scheme: dark; \}/);
  for (const [name, [light, dark]] of Object.entries(STYLES.find((s) => s.id === 'cyber').card)) assert.equal(light, dark, name);
});

test('Cyberpunk and K-pop use a clear monospaced font of the system', () => {
  for (const id of ['cyber', 'kpop']) assert.match(css(id), /--font: ui-monospace, .*monospace;/, id);
});

test('Age of Sail, Cyberpunk and K-pop have a scene behind the words of the day', () => {
  for (const id of ['voyage', 'cyber', 'kpop']) assert.ok(css(id).includes(`url(/styles/${id}/scene.svg)`), id);
});
