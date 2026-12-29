/**
 * Build extension/data/daily.json, the sentences of the day, from scripts/data/daily-<language>.txt.
 * Usage: node scripts/build_daily.mjs
 * A sentence is [Tatoeba id, sentence, translation, the word to learn as it stands in the sentence].
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { japaneseParts } from '../extension/lib/japanese.js';
import { koreanEntries } from '../extension/lib/korean.js';

const url = (path) => new URL(`../${path}`, import.meta.url);
const files = {};
const file = (path) => (files[path] ??= JSON.parse(readFileSync(url(`extension/data/${path}.json`), 'utf8')));
const load = async (name) => file(`ko/${name}`);

/** The hardest noun, verb or adjective of a Korean sentence. */
async function hardest(text) {
  let best = { score: -1 };
  for (const token of text.match(/[가-힣]+/g)) {
    const [found] = await koreanEntries(token, load);
    const pos = found?.row[3][0][0];
    if (!'名動形'.includes(pos ?? '-') || found.word.length < 2) continue;
    const score = Number(found.row[1] || 0) * 10 + found.word.length;
    if (score > best.score) best = { score, token };
  }
  return best.token;
}

const daily = {};
const missing = [];
for (const lang of ['en', 'ko', 'ja']) {
  const lines = readFileSync(url(`scripts/data/daily-${lang}.txt`), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
  daily[lang] = await Promise.all(lines.map(async (line) => {
    const [id, text, zh, word] = line.split(' | ');
    if (lang === 'ko' && word && !(await koreanEntries(word, load)).length) missing.push(`${word}: ${text}`);
    if (lang === 'ja' && !(await japaneseParts(text, async (n) => file(`ja/${n}`))).some((p) => p.text === word && p.words.length)) missing.push(`${word}: ${text}`);
    return [Number(id), text, zh, word ?? await hardest(text)];
  }));
}
if (missing.length) throw new Error(`Not in the dictionary:\n${missing.join('\n')}`);
writeFileSync(url('extension/data/daily.json'), `${JSON.stringify(daily)}\n`);
console.log(Object.entries(daily).map(([lang, list]) => `${lang} ${list.length}`).join(', '));
