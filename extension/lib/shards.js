import { converter } from './hant.js';

const shards = new Map();

/** The bundled dictionary of one letter. */
export function loadShard(letter) {
  if (!shards.has(letter)) {
    shards.set(letter, fetch(chrome.runtime.getURL(`data/${letter}.json`)).then((r) => r.json()));
  }
  return shards.get(letter);
}

const english = new Map();

/** The bundled English definitions of the exam words with one letter. */
export function loadEnglish(letter) {
  if (!english.has(letter)) {
    english.set(letter, fetch(chrome.runtime.getURL(`data/english/${letter}.json`)).then((r) => r.json()));
  }
  return english.get(letter);
}

let hant;

/** The function that turns Simplified into Traditional Chinese. Loaded only when it is needed. */
export function loadHant() {
  hant ??= fetch(chrome.runtime.getURL('data/hant.json')).then((r) => r.json()).then(converter);
  return hant;
}
