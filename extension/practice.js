import { getSetting, putSetting } from './lib/db.js';
import { button, el, inLang } from './lib/dom.js';
import { keyOf } from './lib/languages.js';
import { lookOf } from './lib/styles.js';
import { SET, SITE, makeSet, suggestWords } from './lib/practice.js';

/** Let the user choose words, and open the website with them. */
export async function choosePractice(dialog, lang, records) {
  const mode = await getSetting(keyOf('exam', lang));
  const suggested = suggestWords(records, mode, Date.now());
  const first = new Set(suggested);
  const byWord = new Map(records.map((r) => [r.word, r]));
  const others = records.filter((r) => !first.has(r.word)).sort((a, b) => a.word.localeCompare(b.word));

  const rows = [...suggested.map((word) => byWord.get(word)), ...others].map((r) => {
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', value: r.word, checked: first.has(r.word) });
    return el('label', '', input, inLang(lang, el('strong', '', r.word)), el('span', 'muted', r.zh.split('\n')[0]));
  });
  const list = el('div', 'practice-list', ...rows);
  const count = el('p', 'muted');
  count.setAttribute('role', 'status');
  const chosen = () => [...list.querySelectorAll('input:checked')].map((input) => input.value);
  const start = button('開始練習', async () => {
    await putSetting('practice', makeSet(lang, mode, lookOf(await getSetting('look')), chosen().map((word) => byWord.get(word)), Date.now()));
    dialog.close();
    // The page asks for the words itself, so that they are not in its address.
    await chrome.tabs.create({ url: `${SITE}/#${chrome.runtime.id}` });
  }, 'primary');
  const update = () => {
    const { length } = chosen();
    count.textContent = `已選 ${length} 個字（最多 ${SET.max} 個）`;
    start.disabled = !length || length > SET.max;
  };
  list.addEventListener('change', update);
  update();

  const search = Object.assign(document.createElement('input'), { type: 'search', placeholder: '搜尋單字或中文', ariaLabel: '搜尋要練習的單字' });
  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    for (const row of rows) row.hidden = !row.textContent.toLowerCase().includes(query);
  });
  const title = el('h2', '', '用這些字出題');
  title.id = 'practice-title';
  dialog.replaceChildren(title,
    el('p', 'muted', '先列出最近忘記和今天要複習的字，你可以更換。'), search, list, count,
    el('p', 'practice-note', '會打開 VocabMon 網站，並把選好的單字、這些字存下的句子，以及語言、考試和風格的設定交給它。看過的網址和其他單字不會給。網站在你的瀏覽器裡出題，不會上傳單字和句子，也沒有使用 AI。答錯的字會排到明天複習。'),
    el('div', 'actions', start, button('取消', () => dialog.close())));
  dialog.showModal();
  start.focus();
}
