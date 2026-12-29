import { lookupLocal } from './dictionary.js';
import { wordForms } from './forms.js';
import { koreanExamples, koreanUsage, lookupKorean } from './korean.js';
import { detect } from './languages.js';
import { loadForms, loadKorean, loadShard, loadUsage } from './shards.js';
import { wordUsage } from './usage.js';

/**
 * Look up a word of any language, or null when it is none. `exact` means that the text is a dictionary
 * form, such as that of a saved word. `others` lists the other words that the text may be a form of.
 */
export async function lookup(text, exact = false) {
  const lang = detect(text);
  const entry = lang === 'ko' ? await lookupKorean(text, loadKorean, exact) : await lookupLocal(text, loadShard);
  return entry && { ...entry, lang };
}

export const usageOf = (record) => (record.lang === 'ko' ? koreanUsage(record, loadKorean) : wordUsage(record, loadUsage));
export const formsOf = async (record) => (record.lang === 'ko' ? null : wordForms(record, loadForms));

/** What the web has for an English word is in the package for the others, or null for English. */
export const bundledOnline = async ({ word, lang }) => (lang === 'ko'
  ? { english: null, examples: await koreanExamples(word, loadKorean), complete: true } : null);
