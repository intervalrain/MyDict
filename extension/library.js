import { FILE_NAME, readBackup } from './lib/backup.js';
import { backUp, backupText, existingBackup, restore, useFolder } from './lib/backup-file.js';
import { allWords, deleteWord, getSetting, onChange, putSetting, updateWord } from './lib/db.js';
import { toCsv } from './lib/csv.js';
import { retag } from './lib/migrate.js';
import { needsHant, withHant } from './lib/hant.js';
import { loadHant } from './lib/shards.js';
import { examTags, examsOf } from './lib/exams.js';
import { LANGUAGES, keyOf, languageOf, soundOf } from './lib/languages.js';
import { formsOf, lookup, usageOf } from './lib/lookup.js';
import { button, el, inLang, speakButton, usageList } from './lib/dom.js';
import { applyLook, changeLook } from './lib/look.js';
import { allowMore, daysUntil, limitOf, planToday, restart } from './lib/schedule.js';
import { SCHEMES, STYLES } from './lib/styles.js';
import { makeMovable, makeTabs } from './lib/window.js';
import { TRIGGERS, switchSite } from './lib/trigger.js';
import { renderDaily } from './daily.js';
import { renderOverview, renderStats } from './dashboard.js';
import { chooseWords, quiz } from './quiz.js';
import { review } from './review.js';

const $ = (id) => document.getElementById(id);
const link = (href, label) => /^https?:/.test(href)
  ? Object.assign(el('a', '', label), { href, target: '_blank', rel: 'noreferrer' })
  : label;

let lang; // the language whose library is shown
let words = [];
let deleted = null;
let filter = ''; // the exam code whose words are listed, '' for all
let limit; // how many words a day, as stored
let extra; // more words that the user asked for today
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

/** The patterns, the forms and the family of a word. A word of the family can be read and saved here. */
async function renderGrammar(box, record) {
  const usage = await usageOf(record);
  if (usage.length) box.append(el('h3', '', '常用文法'), usageList(usage, record.lang));
  const grammar = await formsOf(record);
  if (!grammar) return;
  const { forms, family } = grammar;
  if (forms.length) {
    box.append(el('h3', '', `${grammar.word} 的變化`), el('p', 'forms', ...forms.map(({ label, form, irregular }) =>
      el('span', 'muted', `${label} `, el('span', irregular ? 'english irregular' : 'english', form), irregular && '（不規則）'))));
  }
  if (!family.length) return;
  const detail = el('p', 'family-word');
  detail.setAttribute('role', 'status');
  box.append(el('h3', '', '詞性家族'), el('p', 'forms', ...family.map(({ word, pos }) => button(`${word} ${pos}`, async () => {
    const entry = await lookup(word);
    const saved = words.some((r) => r.word === entry.word);
    const { url, title } = record.contexts[0] ?? { url: '', title: '' };
    detail.replaceChildren(el('strong', '', entry.word), ` ${entry.zh.replaceAll('\n', '　')} `, saved ? el('span', 'muted', '已在字庫') : button('存進字庫', async () => {
      await chrome.runtime.sendMessage({ type: 'save', text: word, context: { sentence: '', url, title } });
      await refresh();
    }));
  }))), detail);
}

function renderBody(body, record) {
  const { english, examples = [] } = record.online ?? {};
  const phonetic = english?.phonetic || soundOf(record);
  body.replaceChildren(inLang(record.lang, el('p', 'muted phonetic', phonetic)), el('p', 'zh', record.zh || '內建字典沒有這個字的中文。'));

  const grammar = el('div');
  body.append(grammar);
  renderGrammar(grammar, record).catch(console.error);

  body.append(el('h3', '', '我在哪裡看到'));
  for (const c of record.contexts) {
    body.append(el('p', '', c.sentence && inLang(record.lang, el('span', 'english', c.sentence)), c.sentence && el('br'), link(c.url, c.title || c.url)));
  }
  if (english) {
    body.append(el('h3', '', '英文解釋'));
    for (const m of english.meanings) {
      for (const d of m.definitions) {
        body.append(el('p', '', el('span', 'muted', `${m.pos} `), d.text, d.example && el('br'), d.example && el('span', 'muted', `“${d.example}”`)));
      }
      if (m.synonyms.length) body.append(el('p', 'muted', `同義字：${m.synonyms.join(', ')}`));
    }
    if (english.source) body.append(el('p', '', link(english.source, english.source.includes('wordnet') ? 'WordNet' : 'Wiktionary')));
  }
  if (examples.length) {
    body.append(el('h3', '', '例句'));
    for (const x of examples) {
      body.append(el('p', '', inLang(record.lang, el('span', 'english', x.en)), ' ', link(x.source, x.source.includes('tatoeba') ? 'Tatoeba' : '韓國語基礎辭典'), x.zh && el('br'), x.zh && el('span', 'muted', x.zh)));
    }
  }
  if (!record.online?.complete) body.append(el('p', 'muted', '網路資料尚未抓齊，下次展開會再試。'));

  body.append(el('div', 'actions',
    speakButton(() => chrome.runtime.sendMessage({ type: 'play', url: english?.audio ?? '', word: record.word })),
    button(record.status === 'known' ? '改回學習中' : '標為已學會', async () => {
      await updateWord(record.word, (r) => r && (r.status === 'known' ? restart(r, Date.now()) : { ...r, status: 'known' }), record.lang);
      refresh();
    }),
    button('刪除', async () => {
      deleted = words.find((r) => r.word === record.word);
      await deleteWord(record.word, record.lang);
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
    el('summary', '', inLang(record.lang, el('strong', '', record.word)),
      el('span', 'tags', ...examTags(record.exams, mode, record.lang).map((tag) => el('span', tag.current ? 'badge current' : 'badge', tag.label))),
      el('span', 'gloss', record.zh.split('\n')[0]), el('span', 'next', nextLabel(record))),
    body);
  node.dataset.word = record.word;
  node.addEventListener('toggle', async () => {
    if (!node.open) return;
    renderBody(body, record);
    if (record.online?.complete) return;
    const reply = await chrome.runtime.sendMessage({ type: 'enrich', entry: { lang: record.lang, word: record.word, lemma: record.lemma, zh: record.zh } });
    if (reply?.value) renderBody(body, Object.assign(record, { online: reply.value }));
  });
  node.open = open;
  return node;
}

const MORE = 10; // words that can be added after the daily limit

function renderToday() {
  const now = Date.now();
  const { queue, postponed } = planToday(words, { mode, limit, extra }, now);
  const due = queue.length;
  const known = words.filter((r) => r.status === 'known').length;
  const next = Math.min(...words.map((r) => daysUntil(r, now)));
  let mood = 'done';
  let title = '今天沒有要複習的字';
  let text = '字庫裡的字都學會了。';
  if (!words.length) {
    [mood, title] = ['empty', '還沒有單字'];
    text = `到任何${languageOf(lang).label}網頁雙擊一個字，再按書籤圖示。安裝前就開著的網頁要先重新整理。`;
  } else if (due) {
    [mood, title] = ['ready', `今天有 ${due} 個字要複習`];
    text = `學習中 ${words.length - known} 個，已學會 ${known} 個。${postponed ? `另有 ${postponed} 個字延到明天。` : ''}`;
  } else if (postponed) {
    title = '今天的複習完成了';
    text = `還有 ${postponed} 個字延到明天。`;
  } else if (next < Infinity) {
    const count = words.filter((r) => daysUntil(r, now) === next).length;
    text = `下次複習是${next === 1 ? '明天' : ` ${next} 天後`}，有 ${count} 個字。`;
  }
  $('today-title').textContent = title;
  $('today-text').textContent = text;
  $('today-mascot').dataset.mood = mood;
  $('start').hidden = !due && !postponed;
  $('open-practice').hidden = !words.length;
  $('start').textContent = due ? '開始複習' : `再多複習 ${Math.min(MORE, postponed)} 張`;
}

function renderFilters() {
  const options = [{ code: '', label: '全部' }, ...examsOf(lang)].map(({ code, label }) => {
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

const openWords = () => new Set([...document.querySelectorAll('#list details[open]')].map((d) => d.dataset.word));

function render() {
  const open = openWords();
  renderToday();
  renderFilters();
  renderOverview($('overview'), { records: words, lang, plan: planToday(words, { mode, limit, extra }, Date.now()), practice });
  renderStats($('stats'), { records: words, lang, practice });
  $('no-words').hidden = words.length > 0;
  for (const node of document.querySelectorAll('.tools, #filters, #list')) node.hidden = !words.length;
  $('notice').replaceChildren(...(deleted ? [`已刪除 ${deleted.word} `, button('復原', async () => {
    const record = deleted;
    deleted = null;
    await updateWord(record.word, (r) => r ?? record, record.lang);
    refresh();
  })] : []));
  renderList(open);
}

function renderList(keep) {
  const open = keep instanceof Set ? keep : openWords();
  const rows = visible().map((r) => row(r, open.has(r.word)));
  $('list').replaceChildren(...(rows.length ? rows : [el('p', 'empty', '沒有符合的單字。')]));
}

async function refresh() {
  const now = languageOf(await getSetting('lang')).code;
  if (now !== lang) {
    lang = now;
    filter = '';
    deleted = null;
  }
  [words, mode, limit, extra] = await Promise.all([allWords(lang), ...[keyOf('exam', lang), 'limit', keyOf('extra', lang)].map((key) => getSetting(key))]);
  // Only the exams of English are asked for. The levels of the others are a choice in the settings.
  $('welcome').hidden = lang !== 'en' || mode !== undefined;
  for (const node of $('languages').children) node.setAttribute('aria-pressed', node.value === lang);
  render();
  renderDaily($('daily'), lang, { isSaved: (word) => words.some((r) => r.word === word), saved: refresh }).catch(console.error);
}

async function startReview() {
  await refresh();
  const plan = () => planToday(words, { mode, limit, extra }, Date.now());
  if (!plan().queue.length) {
    // The daily limit is reached, and the user wants more.
    extra = allowMore(MORE, plan().done, limit, Date.now());
    await putSetting(keyOf('extra', lang), extra);
  }
  const { queue } = plan();
  if (!queue.length) return;
  $('library').hidden = true;
  await review($('review'), queue);
  await refresh();
  $('library').hidden = false;
  $('start').focus();
}
$('start').onclick = startReview;

async function practice(records) {
  $('library').hidden = true;
  await quiz($('review'), lang, records);
  await refresh();
  $('library').hidden = false;
  $('open-practice').focus();
}
$('open-practice').onclick = async () => {
  const chosen = await chooseWords($('practice'), lang, mode, words);
  if (chosen) await practice(chosen);
};

async function chooseMode(code) {
  await putSetting(keyOf('exam', lang), code);
  await refresh();
}

async function chooseLanguage(code) {
  await putSetting('lang', code);
  await refresh();
}
$('languages').append(...LANGUAGES.map(({ code, label }) => Object.assign(button(label, () => chooseLanguage(code)), { value: code })));

for (const { code, name, label } of examsOf('en')) $('choices').append(button(`${label} ${name}`, () => chooseMode(code)));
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

async function renderOffSites() {
  const sites = (await getSetting('offSites')) ?? [];
  $('off-sites').hidden = !sites.length;
  $('off-list').replaceChildren(...sites.map((site) => {
    const node = button('恢復', async () => {
      await putSetting('offSites', switchSite(await getSetting('offSites'), site, false));
      await renderOffSites();
    });
    node.type = 'button';
    node.ariaLabel = `在 ${site} 恢復`;
    return el('p', 'setting', el('span', '', site), node);
  }));
}

const showTab = makeTabs($('settings-tabs'));
const showView = makeTabs($('views'));
if (document.getElementById(`view-${location.hash.slice(1)}`)) showView(`view-${location.hash.slice(1)}`);
// So that a reload, or a bookmark, opens the same view.
$('views').addEventListener('click', ({ target }) => { if (target.role === 'tab') history.replaceState(null, '', `#${target.id.slice(5)}`); });
makeMovable($('settings'), $('settings-bar'), $('settings-grip'));

function renderExams() {
  $('set-exam').querySelector('legend').textContent = lang === 'en' ? '準備考試' : '優先複習的程度';
  choices('set-exam', [...examsOf(lang).map((e) => ({ value: e.code, label: e.name === 'JLPT' ? e.label : `${e.label} ${e.name}` })), { value: '', label: '不指定' }], mode ?? '', chooseMode);
}

async function openSettings() {
  const look = await applyLook();
  await renderBackup();
  choices('set-lang', LANGUAGES.map((l) => ({ value: l.code, label: l.label })), lang, async (code) => {
    await chooseLanguage(code);
    renderExams();
  });
  renderExams();
  choices('set-style', STYLES.map((s) => ({ value: s.id, label: s.label })), look.style, (style) => changeLook({ style }));
  choices('set-scheme', SCHEMES.map((s) => ({ value: s.id, label: s.label })), look.scheme, (scheme) => changeLook({ scheme }));
  $('set-limit').value = limitOf(limit);
  choices('set-trigger', TRIGGERS.map((t) => ({ value: t.id, label: t.label })), (await getSetting('trigger')) ?? '', (id) => putSetting('trigger', id));
  await renderOffSites();
  $('set-style').hidden = STYLES.length < 2;
  $('settings').showModal();
  $('settings-tabs').querySelector('[aria-selected=true]').focus();
}
$('open-settings').onclick = () => {
  $('restore-text').textContent = '';
  openSettings();
};
// A click outside the window lands on the dialog itself.
$('settings').addEventListener('click', (event) => { if (event.target === $('settings')) $('settings').close(); });

for (const id of ['search', 'status', 'sort']) $(id).addEventListener('input', renderList);
$('set-limit').onchange = async ({ target }) => {
  await putSetting('limit', limitOf(target.valueAsNumber));
  await refresh();
  target.value = limitOf(limit);
};

function download(text, type, name) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('export').onclick = () => download(toCsv(words), 'text/csv', lang === 'en' ? 'vocabmon.csv' : `vocabmon-${lang}.csv`);
$('download-backup').onclick = async () => download(await backupText(), 'application/json', FILE_NAME);

const timeOf = (time) => new Date(time).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' });

async function renderBackup() {
  const [folder, { at, paused } = {}] = await Promise.all([getSetting('backup'), getSetting('backupState')]);
  const last = at ? `上次備份：${timeOf(at)}。` : '';
  $('backup-text').textContent = folder ? `自動備份到「${folder.name}」資料夾。${last}` : '選一個資料夾，之後每次存字或複習都會自動備份。';
  $('choose-folder').textContent = folder ? '更換' : '選擇資料夾';
  $('stop-backup').hidden = !folder;
  $('paused').hidden = !folder || !paused;
  $('paused-text').textContent = paused === 'permission'
    ? `自動備份已暫停，因為瀏覽器收回了資料夾的權限。${last}`
    : `自動備份已暫停，因為無法寫入「${folder?.name}」資料夾。${last}`;
  $('resume-backup').textContent = paused === 'permission' ? '允許存取' : '再試一次';
}

$('resume-backup').onclick = async () => {
  const folder = await getSetting('backup');
  await folder.requestPermission({ mode: 'readwrite' }).catch(console.warn);
  await backUp();
  await renderBackup();
};

async function restoreText(text) {
  try {
    const { added, updated } = await restore(text);
    $('restore-text').textContent = `還原完成：新增 ${added} 個字，更新 ${updated} 個字。`;
    await applyLook();
    await refresh();
    await retagOnce();
    return true;
  } catch (error) {
    $('restore-text').textContent = error.message;
    return false;
  }
}

for (const node of document.querySelectorAll('.choose-file')) node.onclick = () => $('backup-file').click();
$('backup-file').onchange = async ({ target }) => {
  const [file] = target.files;
  target.value = ''; // so that the same file can be chosen again
  if (!file) return;
  await restoreText(await file.text());
  showTab('tab-backup');
  if (!$('settings').open) await openSettings();
  $('restore-text').scrollIntoView({ block: 'center' });
};

/** Ask what to do with a backup that is already in the chosen folder. */
function askAbout(folder, text) {
  let found;
  try {
    found = readBackup(text);
  } catch { /* not a backup of ours: it can only be replaced */ }
  const finish = async (use) => {
    $('found').hidden = true;
    if (use) await useFolder(folder);
    await renderBackup();
  };
  $('found-text').textContent = found
    ? `「${folder.name}」裡已經有一份備份：${found.entries.length} 個字，${timeOf(found.savedAt)}。要先還原嗎？`
    : `「${folder.name}」裡已經有 ${FILE_NAME}，但它不是有效的備份檔。`;
  $('found-actions').replaceChildren(
    ...(found ? [button('還原，並繼續備份到這裡', async () => finish(await restoreText(text)), 'primary')] : []),
    button('用目前的字庫取代它', () => finish(true)),
    button('取消', () => finish(false)),
  );
  // Inside a form, a button would otherwise close the window.
  for (const node of $('found-actions').children) node.type = 'button';
  $('found').hidden = false;
  $('found').scrollIntoView({ block: 'center' });
}

$('choose-folder').onclick = async () => {
  let folder;
  try {
    folder = await window.showDirectoryPicker({ id: 'backup', mode: 'readwrite', startIn: 'documents' });
  } catch (error) {
    if (error.name !== 'AbortError') $('restore-text').textContent = '無法使用這個資料夾，請選另一個。';
    return;
  }
  const text = await existingBackup(folder);
  if (text !== null) return askAbout(folder, text);
  await useFolder(folder);
  await renderBackup();
};
$('stop-backup').onclick = async () => {
  await useFolder(null);
  await renderBackup();
};

onChange(() => chrome.runtime.sendMessage({ type: 'changed' }));
chrome.runtime.onMessage.addListener((message) => { if (message.target === 'library') renderBackup(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyLook(); refresh(); } });

// Words saved by an older version lack the exam tags added since.
async function retagOnce() {
  if (!(await getSetting('retag'))) return;
  for (const { word, lang: of, exams } of await retag(await allWords(), (w) => lookup(w, true))) {
    await updateWord(word, (record) => record && { ...record, exams }, of);
  }
  await putSetting('retag', false);
  await refresh();
}

/** Words saved before 0.8.0 may have example translations in Simplified Chinese. */
async function convertExamples() {
  const old = (await allWords('en')).filter((r) => needsHant(r.online));
  for (const { word, online } of old) {
    const converted = await withHant(online, loadHant);
    await updateWord(word, (record) => record && { ...record, online: converted }, 'en');
  }
  if (old.length) await refresh();
}

await applyLook();
await refresh();
await retagOnce();
await convertExamples();
// Catch up on changes that could not be written, and find out whether the folder may still be used.
await backUp();
await renderBackup();
