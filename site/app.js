import { bundledEnglish } from './lib/dictionary.js';
import { button, el, inLang, speakButton, usageList } from './lib/dom.js';
import { LANGUAGES, languageOf, soundOf } from './lib/languages.js';
import { bundledOnline, lookup, marksOf, usageOf } from './lib/lookup.js';
import { loadDaily, loadEnglish } from './lib/shards.js';
import { STYLES, lookOf, wordsOf } from './lib/styles.js';
import { pickVoice } from './lib/voice.js';
import { choicesFor, clozeOf, shuffle } from './practice.js';

const app = document.getElementById('app');
const RELEASES = 'https://github.com/intervalrain/VocabMon/releases/latest';

/** Ask the extension that opened this page. Resolves to null when there is no answer. */
function ask(message) {
  const id = location.hash.slice(1);
  return new Promise((resolve) => {
    if (!/^[a-p]{32}$/.test(id) || !globalThis.chrome?.runtime?.sendMessage) return resolve(null);
    chrome.runtime.sendMessage(id, message, (reply) => resolve(chrome.runtime.lastError ? null : reply ?? null));
  });
}

let look = lookOf(JSON.parse(localStorage.getItem('look') ?? '{}'));
function show(next) {
  look = lookOf(next);
  localStorage.setItem('look', JSON.stringify(look)); // look.js reads it before the page is drawn
  document.documentElement.dataset.scheme = look.scheme;
  document.documentElement.dataset.style = look.style;
  const link = document.getElementById('style');
  const href = `styles/${look.style}/style.css`;
  if (link.getAttribute('href') !== href) link.href = href;
  document.getElementById('styles').value = look.style;
  for (const node of document.querySelectorAll('.gallery button')) node.setAttribute('aria-pressed', node.value === look.style);
}

function speak(word, lang) {
  const { locale } = languageOf(lang);
  const voices = speechSynthesis.getVoices();
  const chosen = pickVoice(voices.map((v) => ({ voiceName: v.name, lang: v.lang, remote: !v.localService })), lang);
  const voice = voices.find((v) => v.name === chosen?.voiceName) ?? null;
  speechSynthesis.cancel();
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(word), { lang: locale, voice, rate: 0.9 }));
}

function mascot(mood) {
  const node = el('div', 'mascot');
  node.dataset.mood = mood;
  node.ariaHidden = 'true';
  return node;
}

function icon(...paths) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(...paths.map((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    return path;
  }));
  return svg;
}

const entriesOf = async (words) => (await Promise.all(words.map((w) => lookup(w, true)))).filter((e) => e?.zh);

/** Words of the daily sentences, for the samples and to fill up the choices of a small set. */
async function someWords(lang, count) {
  const rows = shuffle((await loadDaily())[lang]).slice(0, count);
  // The sentences have forms such as "subscribing" and 취소되었다. The dictionary form is the one to learn.
  const found = await Promise.all(rows.map((row) => lookup(row[3])));
  return entriesOf([...new Set(found.filter(Boolean).map((e) => e.lemma || e.word))]);
}

const sentences = new Map();
function loadSentences(letter) {
  if (!sentences.has(letter)) sentences.set(letter, fetch(`sentences/${letter}.json`).then((r) => r.json()));
  return sentences.get(letter);
}

/** Example sentences, those with a translation first. */
async function examplesOf(entry) {
  const online = await bundledOnline(entry);
  if (online) return online.examples;
  const translated = [];
  for (const word of new Set([entry.word, entry.lemma].filter(Boolean).map((w) => w.toLowerCase()))) {
    const file = await loadSentences(word[0]);
    if (Object.hasOwn(file, word)) translated.push(...file[word].map(([en, zh, id]) => ({ en, zh, source: `https://tatoeba.org/sentences/show/${id}` })));
  }
  const english = await bundledEnglish(entry, loadEnglish);
  return [...shuffle(translated), ...(english?.meanings ?? []).flatMap((m) => m.definitions).filter((d) => d.example).map((d) => ({ en: d.example, zh: '', source: '' }))];
}

function gap() {
  const node = el('span', 'gap');
  node.role = 'img';
  node.ariaLabel = '空格';
  return node;
}

async function practice(set, isSample) {
  const { id, lang, words, sentences = {} } = set;
  app.replaceChildren(el('p', 'empty', '準備題目…'));

  /** A word with the gap in the user's own sentence, or null when there is nothing to ask with. */
  async function prepare(word) {
    const found = await lookup(word, true);
    if (!found) return null;
    const entry = { ...found, word };
    const own = await clozeOf((sentences[word] ?? []).map((en) => ({ en, zh: '', source: '' })), (s) => marksOf(entry, s));
    return entry.zh || own ? { ...entry, own } : null;
  }

  const [entries, fillers] = await Promise.all([Promise.all(words.map(prepare)).then((list) => list.filter(Boolean)), someWords(lang, 30)]);
  if (!entries.length) return home('這些字在內建字典裡沒有中文，也沒有可用的句子，沒辦法出題。請換幾個字再試。');
  const skipped = words.filter((w) => !entries.some((e) => e.word === w));
  const skippedNote = () => skipped.length > 0 && el('p', 'skipped', `這次沒有考：${skipped.join('、')}。字典裡沒有中文，也沒有可用的句子。`);
  const queue = shuffle(entries);
  const wrong = new Set();
  const sending = [];
  let done = 0;
  let pick = null; // answers the question that is shown

  document.onkeydown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (/^[1-4]$/.test(event.key)) pick?.(Number(event.key) - 1);
  };

  async function next() {
    if (!queue.length) return finish();
    const entry = queue[0];
    const [cloze, usage] = await Promise.all([entry.own ?? examplesOf(entry).then((list) => clozeOf(list, (s) => marksOf(entry, s))), usageOf(entry)]);
    const choices = choicesFor(entry, entries.filter((e) => e !== entry), fillers);
    const sentence = cloze && inLang(lang, el('p', 'cloze english', ...cloze.parts.map((p) => (p.hit ? gap() : p.text))));
    const translation = el('p', 'translation');
    const says = el('p', 'bubble', wrong.has(entry.word) ? '再試一次這個字' : cloze ? '空格裡是哪個字？' : '哪個字是這個意思？');
    says.setAttribute('role', 'status');
    const companion = el('div', 'companion', mascot('ready'), says);
    const nodes = choices.map((word, i) => button('', () => pick?.(i)));
    nodes.forEach((node, i) => node.append(el('span', 'key', String(i + 1)), inLang(lang, el('span', '', choices[i]))));
    const learned = el('div');
    const actions = el('div', 'review-actions');
    pick = async (i) => {
      if (!nodes[i]) return;
      pick = null;
      const right = choices[i] === entry.word;
      nodes.forEach((node, n) => {
        node.disabled = true;
        const mark = choices[n] === entry.word ? ['right', '✓'] : n === i ? ['wrong', '✕'] : null;
        if (!mark) return;
        node.classList.add(mark[0]);
        node.firstChild.textContent = mark[1];
      });
      queue.shift();
      if (right) done += 1;
      else {
        queue.push(entry);
        // At once, so that a mistake counts even if the page is closed before the end.
        if (!wrong.has(entry.word) && !isSample) sending.push(ask({ type: 'missed', id, word: entry.word }));
        wrong.add(entry.word);
      }
      progress.value = done;
      count.textContent = `${done} / ${entries.length}`;
      companion.firstChild.dataset.mood = right ? 'remembered' : 'forgotten';
      says.textContent = right ? '答對了！' : `答案是 ${entry.word}，等一下再考一次`;
      sentence?.replaceChildren(...cloze.parts.map((p) => (p.hit ? el('mark', '', p.text) : p.text)));
      if (cloze?.zh) translation.textContent = cloze.zh;
      learned.className = 'learned';
      learned.append(inLang(lang, el('strong', 'english', entry.word)), inLang(lang, el('span', 'muted phonetic', soundOf(entry))), speakButton(() => speak(entry.word, lang)),
        cloze?.source ? Object.assign(el('a', 'source', '例句來源'), { href: cloze.source, target: '_blank', rel: 'noreferrer' }) : '', usageList(usage, lang) || '');
      const go = button(queue.length ? '下一題' : '看結果', next, 'primary');
      actions.replaceChildren(go);
      go.focus({ preventScroll: true });
      actions.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    const progress = Object.assign(document.createElement('progress'), { max: entries.length, value: done, ariaLabel: '進度' });
    const count = el('span', 'muted', `${done} / ${entries.length}`);
    app.replaceChildren(el('div', 'quiz',
      el('div', 'review-top', progress, count), companion,
      el('div', cloze?.parts.reduce((n, p) => n + p.text.length, 0) > 160 ? 'flashcard long' : 'flashcard',
        entry.own && el('p', 'own', '你存下的句子'), sentence, sentence && translation, el('p', sentence ? 'hint' : 'hint alone', entry.zh || '字典裡沒有這個字的中文')),
      el('div', 'answers', ...nodes), learned, actions, el('p', 'muted keys', sentence ? '選項是單字的原形。按 1–4 也可以作答' : '按 1–4 也可以作答'), skippedNote()));
    scrollTo(0, 0);
  }

  async function finish() {
    document.onkeydown = null;
    const lost = (await Promise.all(sending)).some((ok) => !ok);
    const right = entries.length - wrong.size;
    const after = !wrong.size ? '全部一次答對，太厲害了！'
      : isSample ? '答錯的字也都再練過一次了。'
        : lost ? '有些答錯的字沒有傳回外掛。請確認 VocabMon 已開啟，再從字庫重新開始。' : `答錯的 ${wrong.size} 個字，明天會再複習。`;
    const again = button('再練習一次', () => practice(set, isSample), 'primary');
    const rows = [...entries].sort((a, b) => wrong.has(b.word) - wrong.has(a.word)).map((e) => {
      const ok = !wrong.has(e.word);
      const sign = Object.assign(el('span', 'key', ok ? '✓' : '✕'), { role: 'img', ariaLabel: ok ? '一次答對' : '答錯過' });
      return el('li', ok ? 'ok' : 'no', sign, inLang(lang, el('strong', '', e.word)), el('span', 'gloss', e.zh.split('\n')[0]));
    });
    app.replaceChildren(el('div', 'quiz',
      el('div', 'flashcard', mascot('done'), el('h2', 'score', String(right), el('span', '', ` / ${entries.length} 一次答對`)), el('p', '', after)),
      el('ul', 'results', ...rows), skippedNote(),
      el('div', 'review-actions', again, isSample ? button('回首頁', () => home()) : '')));
    again.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
  await next();
}

function home(problem = '') {
  document.onkeydown = null;
  const samples = LANGUAGES.map(({ code, label }) => button(`試試${label}`, async () => {
    const words = (await someWords(code, 8)).map((e) => e.word);
    await practice({ id: 0, lang: code, words: words.slice(0, 5) }, true);
  }, code === 'en' ? 'primary' : ''));
  const note = problem && el('p', '', problem);
  if (note) { note.id = 'problem'; note.setAttribute('role', 'alert'); }
  // The same name as in the library, because the styles draw their scene there.
  const hero = el('section', '', el('div', '', el('h2', '', '把遇到的單字，練成記得的單字'),
    el('p', '', '在網頁上雙擊英文、韓文、日文單字，存進自己的字庫，再到這裡用讀過的句子練習。'),
    el('div', 'actions', ...samples)), mascot('ready'));
  hero.id = 'today';
  const step = (paths, title, text) => el('li', '', icon(...paths), el('strong', '', title), text);
  const gallery = el('div', 'gallery', ...STYLES.map((s) => {
    const node = button('', () => show({ ...look, style: s.id }));
    node.value = s.id;
    node.append(Object.assign(document.createElement('img'), { src: `styles/${s.id}/ready.svg`, alt: '' }), s.label);
    return node;
  }));
  app.replaceChildren(...[note, hero,
    el('ol', 'steps',
      step(['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M16.5 16.5 21 21'], '雙擊就查', '馬上看到中文、發音與常用文法，不用離開網頁。'),
      step(['M6 3h12v18l-6-4.5L6 21z'], '想學再存', '按下書籤才會記錄，並留下當時看到的句子。'),
      step(['M20 11a8 8 0 1 0-2.3 6.3', 'M20 5v6h-6'], '練到記得', '用自己的字出題，答錯的字明天再複習。')),
    el('h2', 'home-title', '選一個陪你練習的風格'), el('p', 'muted', '在外掛裡選哪一種，網站就跟著換。先在這裡試穿看看。'), gallery,
    el('div', 'get', el('p', '', el('strong', '', '免費，不用註冊，沒有廣告'), el('br'), '支援 Chrome 與 Edge'),
      Object.assign(el('a', '', '下載 VocabMon'), { href: RELEASES }))].filter(Boolean));
  show(look);
}

document.getElementById('styles').append(...STYLES.map((s) => new Option(s.label, s.id)));
document.getElementById('styles').onchange = ({ target }) => show({ ...look, style: target.value });

async function start() {
  show(look);
  if (!location.hash) return home();
  const set = await ask({ type: 'set' });
  if (!set) return home('沒有收到單字。請回到 VocabMon 的字庫，再按一次「用這些字出題」。');
  show(set.look);
  return practice(set, false);
}
window.addEventListener('hashchange', start);
await start();
