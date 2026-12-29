import { wordsIn } from './daily.js';
import { lookupLocal } from './dictionary.js';
import { wordForms } from './forms.js';
import { highlight } from './highlight.js';
import { japaneseExamples, japaneseParts, japaneseUsage, lookupJapanese } from './japanese.js';
import { koreanExamples, koreanUsage, lookupKorean } from './korean.js';
import { detect } from './languages.js';
import { loadForms, loadJapanese, loadKorean, loadShard, loadUsage } from './shards.js';
import { wordUsage } from './usage.js';

/** The languages whose dictionary is complete in the package. English also asks the web. */
const BUNDLED = {
  ko: { load: loadKorean, look: lookupKorean, usage: koreanUsage, examples: koreanExamples },
  ja: { load: loadJapanese, look: lookupJapanese, usage: japaneseUsage, examples: japaneseExamples },
};

/**
 * Look up a word of any language, or null when it is none. `exact` means that the text is a dictionary
 * form, such as that of a saved word. `before` is what stands before a Japanese text, and the text may go on
 * after the word. `others` lists the other words that the text may be a form of.
 */
export async function lookup(text, exact = false, before = '') {
  const lang = detect(text);
  const own = BUNDLED[lang];
  const entry = own ? await own.look(text, own.load, exact, before) : await lookupLocal(text, loadShard);
  return entry && { ...entry, lang };
}

export const usageOf = (record) => {
  const own = BUNDLED[record.lang];
  return own ? own.usage(record, own.load) : wordUsage(record, loadUsage);
};
export const formsOf = async (record) => (BUNDLED[record.lang] ? null : wordForms(record, loadForms));

/** What the web has for an English word is in the package for the others, or null for English. */
export async function bundledOnline({ word, lang }) {
  const own = BUNDLED[lang];
  return own ? { english: null, examples: await own.examples(word, own.load), complete: true } : null;
}

/** Split a sentence into { text, word } parts, where `word` is what to look up, or false for what is between the words. */
export async function partsOf(lang, sentence) {
  if (lang !== 'ja') return wordsIn(sentence).map(({ text, word }) => ({ text, word: word && text }));
  return (await japaneseParts(sentence, loadJapanese)).map(({ text, words }) => ({ text, word: words[0] ?? false }));
}

/** Split a sentence into { text, hit } parts, where `hit` marks the word of a record. */
export async function marksOf({ word, lang }, sentence) {
  if (lang !== 'ja') return highlight(sentence, word, (w) => lookup(w));
  return (await japaneseParts(sentence, loadJapanese)).map(({ text, words }) => ({ text, hit: words.includes(word) }));
}
