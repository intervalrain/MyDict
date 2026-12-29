import { allWords, deleteWord, getSetting, putSetting, updateWord } from './lib/db.js';
import { toCsv } from './lib/csv.js';
import { lookupLocal } from './lib/dictionary.js';
import { retag } from './lib/migrate.js';
import { needsHant, withHant } from './lib/hant.js';
import { loadHant, loadShard } from './lib/shards.js';
import { EXAMS, examTags } from './lib/exams.js';
import { button, el } from './lib/dom.js';
import { applyLook, changeLook } from './lib/look.js';
import { daysUntil, dueWords, restart } from './lib/schedule.js';
import { SCHEMES, STYLES } from './lib/styles.js';
import { review } from './review.js';

const $ = (id) => document.getElementById(id);
const link = (href, label) => /^https?:/.test(href)
  ? Object.assign(el('a', '', label), { href, target: '_blank', rel: 'noreferrer' })
  : label;

let words = [];
let deleted = null;
let filter = ''; // the exam code whose words are listed, '' for all
let mode; // an exam code, '' for none, undefined until the user has answered

const byWord = (a, b) => a.word.localeCompare(b.word);
const SORTS = {
  new: (a, b) => b.savedAt - a.savedAt,
  az: byWord,
  due: (a, b) => daysUntil(a, Date.now()) - daysUntil(b, Date.now()) || byWord(a, b),
};

function visible() {
  const query = $('search').value.trim().toLowerCase();
  return words
    .filter((r) => (!query || r.word.toLowerCase().includes(query) || r.zh.includes(query))
      && r.exams.includes(filter)
      && (!$('status').value || r.status === $('status').value))
    .sort(SORTS[$('sort').value]);
}

function renderBody(body, record) {
  const { english, examples = [] } = record.online ?? {};
  const phonetic = english?.phonetic || (record.phonetic && `/${record.phonetic}/`);
  body.replaceChildren(el('p', 'muted phonetic', phonetic), el('p', 'zh', record.zh || '內建字典沒有這個字的中文。'));

  body.append(el('h3', '', '我在哪裡看到'));
  for (const c of record.contexts) {
    body.append(el('p', '', el('span', 'english', c.sentence), el('br'), link(c.url, c.title || c.url)));
  }
  if (english) {
    body.append(el('h3', '', '英文解釋'));
    for (const m of english.meanings) {
      for (const d of m.definitions) {
        body.append(el('p', '', el('span', 'muted', `${m.pos} `), d.text, d.example && el('br'), d.example && el('span', 'muted', `“${d.example}”`)));
      }
      if (m.synonyms.length) body.append(el('p', 'muted', `同義字：${m.synonyms.join(', ')}`));
    }
    if (english.source) body.append(el('p', '', link(english.source, 'Wiktionary')));
  }
  if (examples.length) {
    body.append(el('h3', '', '例句'));
    for (const x of examples) {
      body.append(el('p', '', el('span', 'english', x.en), ' ', link(x.source, 'Tatoeba'), x.zh && el('br'), x.zh && el('span', 'muted', x.zh)));
    }
  }
  if (!record.online?.complete) body.append(el('p', 'muted', '網路資料尚未抓齊，下次展開會再試。'));

  body.append(el('div', 'actions',
    button('🔊 發音', () => chrome.runtime.sendMessage({ type: 'play', url: english?.audio ?? '', word: record.word })),
    button(record.status === 'known' ? '改回學習中' : '標為已學會', async () => {
      await updateWord(record.word, (r) => r && (r.status === 'known' ? restart(r, Date.now()) : { ...r, status: 'known' }));
      refresh();
    }),
    button('刪除', async () => {
      deleted = words.find((r) => r.word === record.word);
      await deleteWord(record.word);
      refresh();
    }),
  ));
}

function nextLabel(record) {
  const days = daysUntil(record, Date.now());
  if (days === Infinity) return '已學會';
  return days === 0 ? '今天複習' : `${days === 1 ? '明天' : `${days} 天後`}複習`;
}

function row(record, open) {
  const body = el('div', 'body');
  const node = el('details', '',
    el('summary', '', el('strong', '', record.word),
      el('span', 'tags', ...examTags(record.exams, mode).map((tag) => el('span', tag.current ? 'badge current' : 'badge', tag.label))),
      el('span', 'gloss', record.zh.split('\n')[0]), el('span', 'next', nextLabel(record))),
    body);
  node.dataset.word = record.word;
  node.addEventListener('toggle', async () => {
    if (!node.open) return;
    renderBody(body, record);
    if (record.online?.complete) return;
    const reply = await chrome.runtime.sendMessage({ type: 'enrich', entry: { word: record.word, lemma: record.lemma, zh: record.zh } });
    if (reply?.value) renderBody(body, Object.assign(record, { online: reply.value }));
  });
  node.open = open;
  return node;
}

function renderToday() {
  const now = Date.now();
  const due = dueWords(words, mode, now).length;
  const known = words.filter((r) => r.status === 'known').length;
  const next = Math.min(...words.map((r) => daysUntil(r, now)));
  let mood = 'done';
  let title = '今天沒有要複習的字';
  let text = '字庫裡的字都學會了。';
  if (!words.length) {
    [mood, title] = ['empty', '還沒有單字'];
    text = '到任何英文網頁雙擊一個字，再按「儲存」。安裝前就開著的網頁要先重新整理。';
  } else if (due) {
    [mood, title] = ['ready', `今天有 ${due} 個字要複習`];
    text = `學習中 ${words.length - known} 個，已學會 ${known} 個。`;
  } else if (next < Infinity) {
    const count = words.filter((r) => daysUntil(r, now) === next).length;
    text = `下次複習是${next === 1 ? '明天' : ` ${next} 天後`}，有 ${count} 個字。`;
  }
  $('today-title').textContent = title;
  $('today-text').textContent = text;
  $('today-mascot').dataset.mood = mood;
  $('start').hidden = !due;
}

function renderFilters() {
  const options = [{ code: '', label: '全部' }, ...EXAMS].map(({ code, label }) => {
    const node = button(`${label} ${words.filter((r) => r.exams.includes(code)).length}`, () => {
      filter = code;
      render();
      $('filters').querySelector('[aria-pressed=true]').focus();
    });
    node.setAttribute('aria-pressed', code === filter);
    return node;
  });
  $('filters').replaceChildren(...options);
}

function render() {
  const open = new Set([...document.querySelectorAll('details[open]')].map((d) => d.dataset.word));
  renderToday();
  renderFilters();
  for (const node of document.querySelectorAll('.tools, #filters, #list')) node.hidden = !words.length;
  $('notice').replaceChildren(...(deleted ? [`已刪除 ${deleted.word} `, button('復原', async () => {
    const record = deleted;
    deleted = null;
    await updateWord(record.word, (r) => r ?? record);
    refresh();
  })] : []));
  const rows = visible().map((r) => row(r, open.has(r.word)));
  $('list').replaceChildren(...(rows.length ? rows : [el('p', 'empty', '沒有符合的單字。')]));
}

async function refresh() {
  [words, mode] = await Promise.all([allWords(), getSetting('exam')]);
  $('welcome').hidden = mode !== undefined;
  render();
}

async function startReview() {
  await refresh();
  const due = dueWords(words, mode, Date.now());
  if (!due.length) return;
  $('library').hidden = true;
  await review($('review'), due);
  await refresh();
  $('library').hidden = false;
  $('start').focus();
}
$('start').onclick = startReview;

async function chooseMode(code) {
  await putSetting('exam', code);
  await refresh();
}

for (const { code, name, label } of EXAMS) $('choices').append(button(`${label} ${name}`, () => chooseMode(code)));
$('choices').append(button('先跳過', () => chooseMode('')));

/** Fill a fieldset of the settings with one choice per option. */
function choices(id, options, current, choose) {
  const group = el('div', 'options', ...options.map(({ value, label }) => {
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: id, value, checked: value === current });
    input.addEventListener('change', () => choose(value));
    return el('label', '', input, el('span', '', label));
  }));
  $(id).querySelector('.options')?.remove();
  $(id).append(group);
}

$('open-settings').onclick = async () => {
  const look = await applyLook();
  choices('set-exam', [...EXAMS.map((e) => ({ value: e.code, label: `${e.label} ${e.name}` })), { value: '', label: '不指定' }], mode ?? '', chooseMode);
  choices('set-style', STYLES.map((s) => ({ value: s.id, label: s.label })), look.style, (style) => changeLook({ style }));
  choices('set-scheme', SCHEMES.map((s) => ({ value: s.id, label: s.label })), look.scheme, (scheme) => changeLook({ scheme }));
  $('set-style').hidden = STYLES.length < 2;
  $('settings').showModal();
};
// A click outside the window lands on the dialog itself.
$('settings').addEventListener('click', (event) => { if (event.target === $('settings')) $('settings').close(); });

for (const id of ['search', 'status', 'sort']) $(id).addEventListener('input', render);
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([toCsv(words)], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'vocabmon.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyLook(); refresh(); } });

// Words saved by an older version lack the exam tags added since.
async function retagOnce() {
  if (!(await getSetting('retag'))) return;
  for (const { word, exams } of await retag(words, (w) => lookupLocal(w, loadShard))) {
    await updateWord(word, (record) => record && { ...record, exams });
  }
  await putSetting('retag', false);
  await refresh();
}

/** Words saved before 0.8.0 may have example translations in Simplified Chinese. */
async function convertExamples() {
  const old = words.filter((r) => needsHant(r.online));
  for (const { word, online } of old) {
    const converted = await withHant(online, loadHant);
    await updateWord(word, (record) => record && { ...record, online: converted });
  }
  if (old.length) await refresh();
}

await applyLook();
await refresh();
await retagOnce();
await convertExamples();
