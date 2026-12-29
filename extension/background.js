import { lookupLocal, lookupOnline } from './lib/dictionary.js';
import { getCache, getWord, putCache, updateWord } from './lib/db.js';
import { pickVoice } from './lib/voice.js';

const shards = new Map();
function loadShard(letter) {
  if (!shards.has(letter)) {
    shards.set(letter, fetch(chrome.runtime.getURL(`data/${letter}.json`)).then((r) => r.json()));
  }
  return shards.get(letter);
}

// One request per word at a time, shared by the card, saving and the library.
const inFlight = new Map();
function start(entry) {
  let lookup = inFlight.get(entry.word);
  if (!lookup) {
    lookup = lookupOnline(entry);
    inFlight.set(entry.word, lookup);
    lookup.all.finally(() => inFlight.delete(entry.word));
  }
  return lookup;
}

async function english(entry) {
  return (await getCache(entry.word))?.english ?? start(entry).english;
}

async function online(entry) {
  const cached = await getCache(entry.word);
  if (cached) return cached;
  const result = await start(entry).all;
  if (result.complete) await putCache(entry.word, result);
  return result;
}

async function enrich(entry) {
  const result = await online(entry);
  await updateWord(entry.word, (record) => record && { ...record, online: result });
  return result;
}

async function save(text, context) {
  const entry = await lookupLocal(text, loadShard);
  if (!entry) return null;
  const seen = { ...context, at: Date.now() };
  const record = await updateWord(entry.word, (old) => old
    ? { ...old, contexts: old.contexts.some((c) => c.sentence === seen.sentence) ? old.contexts : [seen, ...old.contexts] }
    : { ...entry, contexts: [seen], status: 'learning', savedAt: Date.now(), online: null });
  if (!record.online?.complete) enrich(entry).catch(console.error);
  return true;
}

async function speak(word) {
  const voiceName = pickVoice(await chrome.tts.getVoices())?.voiceName;
  await chrome.tts.speak(word, { voiceName, lang: 'en-US', rate: 0.9 });
}

let offscreen;
async function play(url, word) {
  if (!url) return speak(word);
  // Pages can block outside audio with their CSP, so play it from our own document.
  if (!(await chrome.offscreen.hasDocument())) {
    offscreen ??= chrome.offscreen.createDocument({
      url: 'offscreen.html', reasons: ['AUDIO_PLAYBACK'], justification: 'Play word pronunciation',
    }).finally(() => { offscreen = null; });
    await offscreen;
  }
  const ok = await chrome.runtime.sendMessage({ target: 'offscreen', url });
  if (!ok) await speak(word);
}

const handlers = {
  async lookup({ text }) {
    const entry = await lookupLocal(text, loadShard);
    return entry && { ...entry, saved: Boolean(await getWord(entry.word)) };
  },
  english: ({ entry }) => english(entry),
  online: ({ entry }) => online(entry),
  enrich: ({ entry }) => enrich(entry),
  save: ({ text, context }) => save(text, context),
  play: ({ url, word }) => play(url, word),
  library: () => openLibrary(),
};

chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message.target === 'offscreen' || !Object.hasOwn(handlers, message.type)) return;
  Promise.resolve(handlers[message.type](message)).then(
    (value) => respond({ value: value ?? null }),
    (error) => { console.error(error); respond({ error: String(error) }); },
  );
  return true;
});

const openLibrary = () => chrome.tabs.create({ url: chrome.runtime.getURL('library.html') }).then(() => null);
chrome.action.onClicked.addListener(openLibrary);
