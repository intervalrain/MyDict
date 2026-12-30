import { converter } from './hant.js';

const files = new Map();

/** A bundled file. */
function load(name) {
  if (!files.has(name)) files.set(name, fetch(new URL(`../data/${name}.json`, import.meta.url)).then((r) => r.json()));
  return files.get(name);
}

/** The bundled dictionary of one letter. */
export const loadShard = (letter) => load(letter);
/** A file of the bundled Korean dictionary: the number of a first consonant, or "bases". */
export const loadKorean = (name) => load(`ko/${name}`);
/** A file of the bundled Japanese dictionary. */
export const loadJapanese = (name) => load(`ja/${name}`);
/** The bundled English definitions of the exam words with one letter. */
export const loadEnglish = (letter) => load(`english/${letter}`);
/** The bundled forms and families of the words with one letter. */
export const loadForms = (letter) => load(`forms/${letter}`);
/** The bundled patterns of words. */
export const loadUsage = () => load('usage');
/** Sentences with a translation for the English exam words with one letter. */
export const loadSentences = (letter) => load(`sentences/${letter}`);
/** The sentences of the day of each language. */
export const loadDaily = () => load('daily');

let hant;

/** The function that turns Simplified into Traditional Chinese. Loaded only when it is needed. */
export function loadHant() {
  hant ??= load('hant').then(converter);
  return hant;
}
