const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const TATOEBA = 'https://api.tatoeba.org/unstable/sentences';

export function normalize(text) {
  const word = text.trim().replace(/’/g, "'").toLowerCase();
  return /^[a-z][a-z' -]{0,59}$/.test(word) ? word : null;
}

/** Look a word up in the bundled dictionary. `loadShard(letter)` returns that letter's JSON. */
export async function lookupLocal(text, loadShard) {
  let word = normalize(text);
  if (!word) return null;
  const shard = await loadShard(word[0]);
  let row = Object.hasOwn(shard, word) ? shard[word] : null;
  if (!row && word.endsWith("'s")) {
    word = word.slice(0, -2);
    row = Object.hasOwn(shard, word) ? shard[word] : null;
  }
  if (!row) return { word, phonetic: '', zh: '', lemma: '', exams: '' };

  const [headword, phonetic, zh, lemma] = row;
  let exams = row[4];
  if (!exams && lemma) {
    const key = lemma.toLowerCase();
    const base = await loadShard(key[0]);
    if (Object.hasOwn(base, key)) exams = base[key][4];
  }
  // Exam words are ordinary vocabulary: show "polish", not "Polish".
  return { word: exams ? word : headword, phonetic, zh, lemma, exams };
}

const POS = { n: 'noun', v: 'verb', vt: 'verb', vi: 'verb', a: 'adjective', adj: 'adjective', ad: 'adverb', adv: 'adverb' };

/** Rank parts of speech by the Chinese gloss, which lists common uses first (Wiktionary goes by etymology). */
function byGloss(zh) {
  const order = [...zh.matchAll(/^([a-z]+)\./gm)].map((m) => POS[m[1]]);
  const rank = (m) => (order.includes(m.partOfSpeech) ? order.indexOf(m.partOfSpeech) : order.length);
  return (a, b) => rank(a) - rank(b);
}

export function parseEnglish(entries, zh = '') {
  const phonetics = entries.flatMap((e) => e.phonetics ?? []);
  const audio = phonetics.map((p) => p.audio).filter((url) => url?.startsWith('https://'));
  return {
    phonetic: entries.map((e) => e.phonetic).find(Boolean) ?? phonetics.map((p) => p.text).find(Boolean) ?? '',
    audio: audio.find((url) => url.includes('-us.')) ?? audio[0] ?? '',
    source: entries[0]?.sourceUrls?.[0] ?? '',
    meanings: entries.flatMap((e) => e.meanings ?? []).sort(byGloss(zh)).slice(0, 4).map((m) => ({
      pos: m.partOfSpeech,
      definitions: m.definitions.slice(0, 3).map((d) => ({ text: d.definition, example: d.example ?? '' })),
      synonyms: (m.synonyms ?? []).slice(0, 5),
    })),
  };
}

/** The bundled English definitions of an exam word, in the same form as those of the web, or null. */
export async function bundledEnglish({ word, lemma, zh }, load) {
  for (const key of [word, lemma].filter(Boolean).map((w) => w.toLowerCase())) {
    const shard = await load(key[0]);
    if (!Object.hasOwn(shard, key)) continue;
    const meanings = [];
    for (const [pos, text, example, synonyms] of shard[key]) {
      let meaning = meanings.find((m) => m.pos === pos);
      if (!meaning) meanings.push(meaning = { pos, partOfSpeech: pos, definitions: [], synonyms: [] });
      meaning.definitions.push({ text, example });
      meaning.synonyms = [...new Set([...meaning.synonyms, ...synonyms])].slice(0, 5);
    }
    return {
      phonetic: '', audio: '', source: 'https://wordnet.princeton.edu/',
      meanings: meanings.sort(byGloss(zh)).map(({ partOfSpeech, ...meaning }) => meaning),
    };
  }
  return null;
}

export function parseExamples(body) {
  const rank = (e) => (e.script === 'Hant' ? 0 : e.zh ? 1 : 2);
  return body.data.map((s) => {
    // Indirect translations are often loose, which misleads learners.
    const direct = (s.translations ?? []).filter((t) => t.is_direct);
    const best = direct.find((t) => t.script === 'Hant') ?? direct[0];
    return { en: s.text, zh: best?.text ?? '', script: best?.script, source: `https://tatoeba.org/sentences/show/${s.id}` };
  }).sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}

async function getJson(url, fetcher, timeout = 8000) {
  const res = await fetcher(url, { signal: AbortSignal.timeout(timeout), credentials: 'omit' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchEnglish({ word, lemma, zh }, fetcher) {
  const body = (await getJson(API + encodeURIComponent(word), fetcher))
    ?? (lemma ? await getJson(API + encodeURIComponent(lemma), fetcher) : null);
  return body ? parseEnglish(body, zh) : null;
}

async function fetchExamples(word, fetcher) {
  const search = async (extra) => {
    const params = new URLSearchParams({ lang: 'eng', q: word, word_count: '5-20', sort: 'relevance', limit: '10', ...extra });
    // Tatoeba handles about one request every 3 seconds per client, so allow for a queue.
    const body = await getJson(`${TATOEBA}?${params}`, fetcher, 20000);
    return body ? parseExamples(body) : [];
  };
  const translated = await search({ 'trans:lang': 'cmn', 'trans:is_direct': 'yes', 'showtrans:lang': 'cmn' });
  return translated.length ? translated : search({});
}

/**
 * Start fetching what the web has. `english` resolves first; `all` adds the slower examples.
 * `all.complete` is false when a source failed, so callers can retry later.
 * `bundled(entry)` returns the definitions that need no request, or null.
 */
export function lookupOnline(entry, fetcher = fetch, bundled = async () => null) {
  const english = bundled(entry).then((found) => found ?? fetchEnglish(entry, fetcher));
  const all = Promise.allSettled([english, fetchExamples(entry.word, fetcher)]).then(([en, ex]) => ({
    english: en.value ?? null,
    examples: ex.value ?? [],
    complete: en.status === 'fulfilled' && ex.status === 'fulfilled',
  }));
  return { english: english.catch(() => null), all };
}
