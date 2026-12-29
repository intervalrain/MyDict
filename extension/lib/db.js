const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('mydict', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('words', { keyPath: 'word' });
      req.result.createObjectStore('cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening;
}

const store = async (name, mode = 'readonly') => (await open()).transaction(name, mode).objectStore(name);

export const getWord = async (word) => request((await store('words')).get(word));
export const allWords = async () => request((await store('words')).getAll());
export const deleteWord = async (word) => request((await store('words', 'readwrite')).delete(word));
export const getCache = async (word) => request((await store('cache')).get(word));
export const putCache = async (word, value) => request((await store('cache', 'readwrite')).put(value, word));

/** Read-modify-write in one transaction. `change` gets the record or undefined; returning undefined skips the write. */
export async function updateWord(word, change) {
  const words = await store('words', 'readwrite');
  const next = change(await request(words.get(word)));
  if (next) await request(words.put(next));
  return next;
}
