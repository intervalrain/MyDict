import { bundledEnglish } from './lib/dictionary.js';
import { button, el, inLang, speakButton, usageList } from './lib/dom.js';
import { LANGUAGES, languageOf, soundOf } from './lib/languages.js';
import { bundledOnline, lookup, marksOf, usageOf } from './lib/lookup.js';
import { loadDaily, loadEnglish } from './lib/shards.js';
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

function speak(word, lang) {
  const { locale } = languageOf(lang);
  const voices = speechSynthesis.getVoices();
  const chosen = pickVoice(voices.map((v) => ({ voiceName: v.name, lang: v.lang, remote: !v.localService })), lang);
  const voice = voices.find((v) => v.name === chosen?.voiceName) ?? null;
  speechSynthesis.cancel();
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(word), { lang: locale, voice, rate: 0.9 }));
}

const entriesOf = async (words) => (await Promise.all(words.map((w) => lookup(w, true)))).filter((e) => e?.zh);

/** The words of the daily sentences fill up the choices of a small set. */
async function someWords(lang, count) {
  const rows = shuffle((await loadDaily())[lang]).slice(0, count);
  // The sentences have forms such as "subscribing" and 취소되었다. The dictionary form is the one to learn.
  const found = await Promise.all(rows.map((row) => lookup(row[3])));
  return entriesOf([...new Set(found.filter(Boolean).map((e) => e.lemma || e.word))]);
}

async function examplesOf(entry) {
  const online = await bundledOnline(entry);
  if (online) return online.examples;
  const english = await bundledEnglish(entry, loadEnglish);
  return (english?.meanings ?? []).flatMap((m) => m.definitions).filter((d) => d.example).map((d) => ({ en: d.example, zh: '' }));
}

async function practice({ id, lang, words }, isSample) {
  app.replaceChildren(el('p', 'empty', '準備題目…'));
  const [entries, fillers] = await Promise.all([entriesOf(words), someWords(lang, 12)]);
  if (!entries.length) return home('這些字在內建字典裡沒有中文，沒辦法出題。請換幾個字再試。');
  const queue = shuffle(entries);
  const total = entries.length;
  const wrong = new Map();
  let unsent = 0;
  let done = 0;
  let pick = null; // answers the question that is shown

  document.onkeydown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (/^[1-4]$/.test(event.key)) pick?.(Number(event.key) - 1);
  };

  async function show() {
    if (!queue.length) return finish();
    const entry = queue[0];
    const [cloze, usage] = await Promise.all([examplesOf(entry).then((list) => clozeOf(list, (s) => marksOf(entry, s))), usageOf(entry)]);
    const choices = choicesFor(entry, entries.filter((e) => e !== entry), fillers);
    const sentence = cloze && inLang(lang, el('p', 'cloze english', ...cloze.parts.map((p) => {
      if (!p.hit) return p.text;
      const gap = el('span', 'gap', ' ');
      gap.ariaLabel = '空格';
      gap.role = 'img';
      return gap;
    })));
    const card = el('div', 'flashcard', sentence, el('p', cloze ? 'hint muted' : 'hint cloze', entry.zh));
    const nodes = choices.map((word, i) => inLang(lang, button(word, () => pick?.(i))));
    const actions = el('div', 'review-actions');
    pick = async (i) => {
      if (!nodes[i]) return;
      pick = null;
      const right = choices[i] === entry.word;
      nodes.forEach((node, n) => {
        node.disabled = true;
        if (choices[n] === entry.word) node.classList.add('right');
        else if (n === i) node.classList.add('wrong');
      });
      queue.shift();
      if (right) done += 1;
      else {
        queue.push(entry);
        if (!wrong.has(entry.word)) {
          wrong.set(entry.word, entry);
          // At once, so that a mistake counts even if the page is closed before the end.
          if (!isSample) ask({ type: 'missed', id, word: entry.word }).then((ok) => { if (!ok) unsent += 1; });
        }
      }
      sentence?.replaceChildren(...cloze.parts.map((p) => (p.hit ? el('mark', '', p.text) : p.text)));
      const verdict = el('p', 'verdict', right ? '答對了！' : `答案是 ${entry.word}`);
      verdict.setAttribute('role', 'status');
      card.append(el('div', 'review-back', verdict,
        el('p', '', inLang(lang, el('strong', 'english', entry.word)), ' ', inLang(lang, el('span', 'muted phonetic', soundOf(entry))), ' ', speakButton(() => speak(entry.word, lang))),
        cloze?.zh && el('p', 'muted', cloze.zh), usageList(usage, lang)));
      const next = button(queue.length ? '下一題' : '看結果', show, 'primary');
      actions.replaceChildren(next);
      next.focus();
    };
    app.replaceChildren(
      el('div', 'review-top', Object.assign(document.createElement('progress'), { max: total, value: done, ariaLabel: '進度' }),
        el('span', 'muted', `${done} / ${total}`, wrong.has(entry.word) && '　再考一次')),
      card, el('div', 'answers', ...nodes), actions, el('p', 'muted keys', cloze ? '選出空格裡的字（原形），也可以按 1–4' : '選出這個意思的字，也可以按 1–4'));
  }

  function finish() {
    document.onkeydown = null;
    const result = wrong.size ? `答錯 ${wrong.size} 個字` : '全部一次答對！';
    const after = !wrong.size ? '' : isSample ? '' : unsent ? '，但有些字沒有傳回外掛。請確認 VocabMon 已開啟，再從字庫重新開始。' : '，明天會再複習。';
    const mascot = el('div', 'mascot');
    mascot.dataset.mood = 'done';
    mascot.ariaHidden = 'true';
    const again = button('再練習一次', () => practice({ id, lang, words }, isSample), 'primary');
    app.replaceChildren(el('div', 'flashcard', mascot, el('h2', '', `練習了 ${total} 個字`), el('p', '', result + after),
      wrong.size > 0 && el('ul', 'missed', ...[...wrong.values()].map((e) => el('li', '', inLang(lang, el('strong', '', e.word)), el('span', 'muted', e.zh.split('\n')[0]))))),
    el('div', 'review-actions', again, isSample ? button('回首頁', () => home()) : ''));
    again.focus();
  }
  await show();
}

function home(problem = '') {
  document.onkeydown = null;
  const mascot = el('div', 'mascot');
  mascot.dataset.mood = 'ready';
  const samples = LANGUAGES.map(({ code, label }) => button(`試試${label}`, async () => {
    const words = (await someWords(code, 8)).map((e) => e.word);
    await practice({ id: 0, lang: code, words: words.slice(0, 5) }, true);
  }, code === 'en' ? 'primary' : ''));
  const note = problem && el('p', '', problem);
  if (note) { note.id = 'problem'; note.setAttribute('role', 'alert'); }
  const hero = el('section', '', el('div', '', el('h2', '', '用自己存的單字練習'),
    el('p', '', '在網頁上遇到的英文、韓文、日文單字，用 VocabMon 存起來，再到這裡用例句練習。'),
    el('div', 'actions', ...samples, Object.assign(el('a', '', '下載外掛'), { href: RELEASES }))), mascot);
  hero.id = 'home';
  app.replaceChildren(...[note, hero, el('ol', 'steps',
    el('li', '', el('strong', '', '1. 查'), '在任何網頁雙擊單字，馬上看到中文與常用文法。'),
    el('li', '', el('strong', '', '2. 存'), '想學的字按書籤圖示，連同當時的句子一起存。'),
    el('li', '', el('strong', '', '3. 練'), '在字庫按「用這些字出題」，答錯的字明天再複習。'))].filter(Boolean));
}

async function start() {
  if (!location.hash) return home();
  const set = await ask({ type: 'set' });
  return set ? practice(set, false) : home('沒有收到單字。請回到 VocabMon 的字庫，再按一次「用這些字出題」。');
}
window.addEventListener('hashchange', start);
await start();
