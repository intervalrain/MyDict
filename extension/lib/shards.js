const shards = new Map();

/** The bundled dictionary of one letter. */
export function loadShard(letter) {
  if (!shards.has(letter)) {
    shards.set(letter, fetch(chrome.runtime.getURL(`data/${letter}.json`)).then((r) => r.json()));
  }
  return shards.get(letter);
}
