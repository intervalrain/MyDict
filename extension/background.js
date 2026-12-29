import { bundledEnglish, lookupOnline } from './lib/dictionary.js';
import { backUp } from './lib/backup-file.js';
import { allWords, getCache, getSetting, getWord, onChange, putCache, putSetting, updateWord } from './lib/db.js';
import { needsHant, withHant } from './lib/hant.js';
import { LANGUAGES, detect, keyOf, languageOf, soundOf } from './lib/languages.js';
import { bundledOnline, formsOf, lookup, usageOf } from './lib/lookup.js';
import { loadEnglish, loadHant } from './lib/shards.js';
import { examTags } from './lib/exams.js';
import { SITE, missed } from './lib/practice.js';
import { dayOf, planToday, saveWord } from './lib/schedule.js';
import { cardVariables, lookOf } from './lib/styles.js';
import { mayOpen, switchSite } from './lib/trigger.js';
import { pickVoice } from './lib/voice.js';

// Changes often come together, such as saving a word and its web answer a moment later.
let waiting;
function backUpSoon() {
  clearTimeout(waiting);
  waiting = setTimeout(async () => {
    await backUp();
    // Tell the library page, if it is open.
    chrome.runtime.sendMessage({ target: 'library' }).catch(() => {});
  }, 1000);
}

/** Show on the icon how many cards are left today. */
async function updateBadge() {
  const now = Date.now();
  const limit = await getSetting('limit');
  let left = 0;
  for (const { code } of LANGUAGES) {
    const [words, mode, extra] = await Promise.all([allWords(code), ...['exam', 'extra'].map((key) => getSetting(keyOf(key, code)))]);
    left += planToday(words, { mode, limit, extra }, now).queue.length;
  }
  await chrome.action.setBadgeText({ text: left ? String(left) : '' });
  // Wake up when the next day starts, for the words that become due.
  await chrome.alarms.create('day', { when: new Date(`${dayOf(now, 1)}T00:00:01`).getTime() });
}
chrome.action.setBadgeBackgroundColor({ color: '#ffcb3d' });
chrome.action.setBadgeTextColor({ color: '#1b2540' });
chrome.alarms.onAlarm.addListener(updateBadge);
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);

function afterChange() {
  backUpSoon();
  updateBadge();
}
onChange(afterChange);

// One request per word at a time, shared by the card, saving and the library.
const inFlight = new Map();
function start(entry) {
  let lookup = inFlight.get(entry.word);
  if (!lookup) {
    lookup = lookupOnline(entry, fetch, (e) => bundledEnglish(e, loadEnglish));
    inFlight.set(entry.word, lookup);
    lookup.all.finally(() => inFlight.delete(entry.word));
  }
  return lookup;
}

async function english(entry) {
  if (entry.lang !== 'en') return null;
  return (await getCache(entry.word))?.english ?? start(entry).english;
}

async function online(entry) {
  const bundled = await bundledOnline(entry);
  if (bundled) return bundled;
  const cached = await getCache(entry.word);
  // Answers cached by versions before 0.8.0 may still be in Simplified Chinese.
  if (cached && !needsHant(cached)) return cached;
  const result = await withHant(cached ?? await start(entry).all, loadHant);
  if (result.complete) await putCache(entry.word, result);
  return result;
}

async function enrich(entry) {
  const result = await online(entry);
  await updateWord(entry.word, (record) => record && { ...record, online: result }, entry.lang);
  return result;
}

async function save(text, context) {
  const found = await lookup(text, true);
  if (!found) return null;
  const { others, ...entry } = found;
  const seen = { ...context, at: Date.now() };
  const record = await updateWord(entry.word, (old) => saveWord(old, entry, seen, seen.at), entry.lang);
  if (!record.online?.complete) enrich(entry).catch(console.error);
  return true;
}

async function speak(word) {
  const lang = detect(word);
  const voiceName = pickVoice(await chrome.tts.getVoices(), lang)?.voiceName;
  await chrome.tts.speak(word, { voiceName, lang: languageOf(lang).locale, rate: 0.9 });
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
  async lookup({ text, exact, before }) {
    const entry = await lookup(text, exact, before);
    if (!entry) return null;
    const [saved, mode, stored, grammar, usage] = await Promise.all([
      getWord(entry.word, entry.lang), getSetting(keyOf('exam', entry.lang)), getSetting('look'), formsOf(entry), usageOf(entry)]);
    const look = lookOf(stored);
    return { ...entry, grammar, usage, sound: soundOf(entry), saved: Boolean(saved), tags: examTags(entry.exams, mode, entry.lang), look: { scheme: look.scheme, variables: cardVariables(look) } };
  },
  async mayOpen({ alt, site }) {
    const [trigger, offSites] = await Promise.all([getSetting('trigger'), getSetting('offSites')]);
    return mayOpen({ trigger, offSites }, { alt, site });
  },
  switchSite: async ({ site, off }) => putSetting('offSites', switchSite(await getSetting('offSites'), site, off)),
  english: ({ entry }) => english(entry),
  online: ({ entry }) => online(entry),
  enrich: ({ entry }) => enrich(entry),
  save: ({ text, context }) => save(text, context),
  play: ({ url, word }) => play(url, word),
  library: async ({ lang }) => {
    await putSetting('lang', lang);
    return openLibrary();
  },
  // The library page may be closed right after a change, so the file is written here.
  changed: () => afterChange(),
};

chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message.target || !Object.hasOwn(handlers, message.type)) return;
  Promise.resolve(handlers[message.type](message)).then(
    (value) => respond({ value: value ?? null }),
    (error) => { console.error(error); respond({ error: String(error) }); },
  );
  return true;
});

// What the website may ask for: the words that the user chose for it with their sentences, and to note a mistake with one of them.
const external = {
  set: () => getSetting('practice'),
  async missed({ id, word }) {
    const set = await getSetting('practice');
    if (set?.id !== id || !set.words.includes(word)) return null;
    await updateWord(word, (record) => record && missed(record, id, Date.now()), set.lang);
    return true;
  },
};

chrome.runtime.onMessageExternal.addListener((message, sender, respond) => {
  if (sender.origin !== SITE || !Object.hasOwn(external, message?.type)) return;
  external[message.type](message).then((value) => respond(value ?? null), (error) => { console.error(error); respond(null); });
  return true;
});

const openLibrary = () => chrome.tabs.create({ url: chrome.runtime.getURL('library.html') }).then(() => null);
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'install') openLibrary(); });
chrome.action.onClicked.addListener(openLibrary);
