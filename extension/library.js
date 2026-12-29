import { allWords, deleteWord, updateWord } from './lib/db.js';
import { toCsv } from './lib/csv.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
};
const button = (label, onclick) => Object.assign(el('button', '', label), { onclick });
const link = (href, label) => /^https?:/.test(href)
  ? Object.assign(el('a', '', label), { href, target: '_blank', rel: 'noreferrer' })
  : label;

let words = [];
let deleted = null;

function visible() {
  const query = $('search').value.trim().toLowerCase();
  return words
    .filter((r) => (!query || r.word.toLowerCase().includes(query) || r.zh.includes(query))
      && r.exams.includes($('exam').value)
      && (!$('status').value || r.status === $('status').value))
    .sort($('sort').value === 'az' ? (a, b) => a.word.localeCompare(b.word) : (a, b) => b.savedAt - a.savedAt);
}

function renderBody(body, record) {
  const { english, examples = [] } = record.online ?? {};
  const phonetic = english?.phonetic || (record.phonetic && `/${record.phonetic}/`);
  body.replaceChildren(el('p', 'muted', phonetic), el('p', 'zh', record.zh || '內建字典沒有這個字的中文。'));

  body.append(el('h2', '', '我在哪裡看到'));
  for (const c of record.contexts) {
    body.append(el('p', '', c.sentence, el('br'), link(c.url, c.title || c.url)));
  }
  if (english) {
    body.append(el('h2', '', '英文解釋'));
    for (const m of english.meanings) {
      for (const d of m.definitions) {
        body.append(el('p', '', el('span', 'muted', `${m.pos} `), d.text, d.example && el('br'), d.example && el('span', 'muted', `“${d.example}”`)));
      }
      if (m.synonyms.length) body.append(el('p', 'muted', `同義字：${m.synonyms.join(', ')}`));
    }
    if (english.source) body.append(el('p', '', link(english.source, 'Wiktionary')));
  }
  if (examples.length) {
    body.append(el('h2', '', '例句'));
    for (const x of examples) {
      body.append(el('p', '', x.en, ' ', link(x.source, 'Tatoeba'), x.zh && el('br'), x.zh && el('span', 'muted', x.zh)));
    }
  }
  if (!record.online?.complete) body.append(el('p', 'muted', '網路資料尚未抓齊，下次展開會再試。'));

  body.append(el('div', 'actions',
    button('🔊 發音', () => chrome.runtime.sendMessage({ type: 'play', url: english?.audio ?? '', word: record.word })),
    button(record.status === 'known' ? '改回學習中' : '標為已學會', async () => {
      await updateWord(record.word, (r) => r && { ...r, status: r.status === 'known' ? 'learning' : 'known' });
      refresh();
    }),
    button('刪除', async () => {
      deleted = words.find((r) => r.word === record.word);
      await deleteWord(record.word);
      refresh();
    }),
  ));
}

function row(record, open) {
  const body = el('div', 'body');
  const node = el('details', '',
    el('summary', '', el('strong', '', record.word), el('span', 'gloss', record.zh.split('\n')[0]),
      record.exams.includes('b') && el('span', 'badge', '多益'),
      record.exams.includes('t') && el('span', 'badge', '托福'),
      record.status === 'known' && el('span', 'muted', '已學會')),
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

function render() {
  const open = new Set([...document.querySelectorAll('details[open]')].map((d) => d.dataset.word));
  const count = (test) => words.filter(test).length;
  $('summary').textContent = `共 ${words.length} 字，多益 ${count((r) => r.exams.includes('b'))}，托福 ${count((r) => r.exams.includes('t'))}，已學會 ${count((r) => r.status === 'known')}`;
  const rows = visible().map((r) => row(r, open.has(r.word)));
  const undo = deleted && el('p', '', `已刪除 ${deleted.word} `, button('復原', async () => {
    const record = deleted;
    deleted = null;
    await updateWord(record.word, (r) => r ?? record);
    refresh();
  }));
  const empty = !rows.length && el('p', 'empty', words.length ? '沒有符合的單字。' : '還沒有單字。到任何英文網頁雙擊一個字，再按「儲存」。');
  $('list').replaceChildren(...[undo, empty, ...rows].filter(Boolean));
}

async function refresh() {
  words = await allWords();
  render();
}

for (const id of ['search', 'exam', 'status', 'sort']) $(id).addEventListener('input', render);
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([toCsv(visible())], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'mydict.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
refresh();
