import { toEntry } from './migrate.js';

const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

function upgrade(db, transaction, from) {
  // Every word belongs to a language, so that each language has its own library.
  const entries = db.createObjectStore('entries', { keyPath: ['lang', 'word'] });
  const settings = db.createObjectStore('settings');
  db.createObjectStore('answers', { keyPath: ['lang', 'word'] });
  if (from === 0) return;

  // v0.1.0 had English only, in `words`, and a `cache` of web answers that can be fetched again.
  db.deleteObjectStore('cache');
  transaction.objectStore('words').getAll().onsuccess = ({ target }) => {
    for (const record of target.result) entries.put(toEntry(record));
    settings.put(true, 'retag');
    db.deleteObjectStore('words');
  };
}

let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    // The former name of the extension. Never change it: saved words would be lost.
    const req = indexedDB.open('mydict', 2);
    req.onupgradeneeded = (event) => upgrade(req.result, req.transaction, event.oldVersion);
    req.onsuccess = () => {
      // Let a newer version of the extension upgrade the database.
      req.result.onversionchange = () => { req.result.close(); opening = null; };
      resolve(req.result);
    };
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}

/** Call `listener` after each change that belongs in a backup. */
let changed = () => {};
export const onChange = (listener) => { changed = listener; };

const store = async (name, mode = 'readonly') => (await open()).transaction(name, mode).objectStore(name);

export const getWord = async (word, lang = 'en') => request((await store('entries')).get([lang, word]));
/** The words of one language, or of all of them. */
export const allWords = async (lang) =>
  request((await store('entries')).getAll(lang && IDBKeyRange.bound([lang], [lang, []])));
export async function deleteWord(word, lang = 'en') {
  await request((await store('entries', 'readwrite')).delete([lang, word]));
  changed();
}

/** Read-modify-write in one transaction. `change` gets the record or undefined; returning undefined skips the write. */
export async function updateWord(word, change, lang = 'en') {
  const entries = await store('entries', 'readwrite');
  const next = change(await request(entries.get([lang, word])));
  if (next) {
    await request(entries.put({ ...next, lang }));
    changed();
  }
  return next;
}

/** Add `records` in one transaction, so that all or none are added. `merge(mine, theirs)` returns the record to keep. */
export async function mergeWords(records, merge) {
  const entries = await store('entries', 'readwrite');
  const { transaction } = entries;
  const done = new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
  const counts = { added: 0, updated: 0 };
  for (const theirs of records) {
    const mine = await request(entries.get([theirs.lang, theirs.word]));
    const next = merge(mine, theirs);
    if (mine && JSON.stringify(mine) === JSON.stringify(next)) continue;
    counts[mine ? 'updated' : 'added'] += 1;
    entries.put(next);
  }
  await done;
  changed();
  return counts;
}

/** Answers of the web sources, kept so that they are not requested again. */
export const getCache = async (word, lang = 'en') => (await request((await store('answers')).get([lang, word])))?.value;
export const putCache = async (word, value, lang = 'en') => request((await store('answers', 'readwrite')).put({ lang, word, value }));

export const getSetting = async (key) => request((await store('settings')).get(key));
export async function putSetting(key, value) {
  await request((await store('settings', 'readwrite')).put(value, key));
  if (['exam', 'look', 'limit', 'extra', 'trigger', 'offSites'].includes(key.split('-')[0])) changed();
}
