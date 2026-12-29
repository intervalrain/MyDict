import { dailySentence, wordsIn } from './lib/daily.js';
import { button, el, speakButton, usageList } from './lib/dom.js';
import { soundOf } from './lib/languages.js';
import { lookup, usageOf } from './lib/lookup.js';
import { dayOf } from './lib/schedule.js';
import { loadDaily } from './lib/shards.js';

let shown; // the language and the day in the box

/** Show the sentence of today in `box`. `isSaved(word)` tells whether a word is in the library, `saved()` follows a save. */
export async function renderDaily(box, lang, { isSaved, saved }) {
  const day = dayOf(Date.now());
  // A word that was chosen stays open while the library changes.
  if (shown === `${lang} ${day}`) return;
  shown = `${lang} ${day}`;
  const now = shown;
  const list = (await loadDaily())[lang];
  if (now !== shown) return;
  box.hidden = !list;
  if (!list) return;
  const { text, zh, word, source } = dailySentence(list, day);
  const detail = el('div', 'daily-word');
  detail.setAttribute('role', 'status');

  async function open(token, node) {
    let entry = await lookup(token);
    // The base form is the one to learn: subscribe rather than subscribing.
    if (entry?.lemma) entry = (await lookup(entry.lemma, true)) ?? entry;
    const usage = await usageOf(entry);
    for (const other of box.querySelectorAll('.daily-text button')) other.setAttribute('aria-pressed', other === node);
    const state = el('span', 'actions');
    const mark = () => state.replaceChildren(isSaved(entry.word) ? el('span', 'muted', '已在字庫') : button('存進字庫', async () => {
      const reply = await chrome.runtime.sendMessage({ type: 'save', text: entry.word, context: { sentence: text, url: source, title: '每日一句' } });
      if (!reply?.value) return state.append(el('span', 'muted', '沒有存到，請再按一次。'));
      await saved();
      mark();
    }));
    mark();
    const sound = soundOf(entry);
    detail.replaceChildren(el('p', '', el('strong', 'english', entry.word), sound && el('span', 'muted', ` ${sound}`)),
      el('p', 'zh', entry.zh || '內建字典沒有這個字的中文。'), usageList(usage.slice(0, 3), lang) || '', state);
  }

  const parts = wordsIn(text).map((part) => {
    if (!part.word) return part.text;
    const node = button(part.text, () => open(part.text, node));
    return node;
  });
  box.replaceChildren(
    el('div', 'daily-head', el('h2', '', '每日一句'), speakButton(() => chrome.runtime.sendMessage({ type: 'play', url: '', word: text }))),
    el('p', 'daily-text english', ...parts), el('p', 'daily-zh', zh), detail,
    el('p', 'muted', '點句子裡的字，就能查詢並存進字庫。例句來自 ', Object.assign(el('a', '', 'Tatoeba'), { href: source, target: '_blank', rel: 'noreferrer' }), '。'));
  await open(word, parts.find((p) => p.textContent?.toLowerCase() === word.toLowerCase()));
}
