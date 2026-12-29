import { converter } from './hant.js';

const shards = new Map();

/** The bundled dictionary of one letter. */
export function loadShard(letter) {
  if (!shards.has(letter)) {
    shards.set(letter, fetch(chrome.runtime.getURL(`data/${letter}.json`)).then((r) => r.json()));
  }
  return shards.get(letter);
}

const korean = new Map();

/** A file of the bundled Korean dictionary: the number of a first consonant, or "bases". */
export function loadKorean(name) {
  if (!korean.has(name)) {
    korean.set(name, fetch(chrome.runtime.getURL(`data/ko/${name}.json`)).then((r) => r.json()));
  }
  return korean.get(name);
}

const japanese = new Map();

/** A file of the bundled Japanese dictionary. */
export function loadJapanese(name) {
  if (!japanese.has(name)) {
    japanese.set(name, fetch(chrome.runtime.getURL(`data/ja/${name}.json`)).then((r) => r.json()));
  }
  return japanese.get(name);
}

const english = new Map();

/** The bundled English definitions of the exam words with one letter. */
export function loadEnglish(letter) {
  if (!english.has(letter)) {
    english.set(letter, fetch(chrome.runtime.getURL(`data/english/${letter}.json`)).then((r) => r.json()));
  }
  return english.get(letter);
}

const forms = new Map();

/** The bundled forms and families of the words with one letter. */
export function loadForms(letter) {
  if (!forms.has(letter)) {
    forms.set(letter, fetch(chrome.runtime.getURL(`data/forms/${letter}.json`)).then((r) => r.json()));
  }
  return forms.get(letter);
}

let usage;

/** The bundled patterns of words. */
export function loadUsage() {
  usage ??= fetch(chrome.runtime.getURL('data/usage.json')).then((r) => r.json());
  return usage;
}

let daily;

/** The sentences of the day of each language. */
export function loadDaily() {
  daily ??= fetch(chrome.runtime.getURL('data/daily.json')).then((r) => r.json());
  return daily;
}

let hant;

/** The function that turns Simplified into Traditional Chinese. Loaded only when it is needed. */
export function loadHant() {
  hant ??= fetch(chrome.runtime.getURL('data/hant.json')).then((r) => r.json()).then(converter);
  return hant;
}
