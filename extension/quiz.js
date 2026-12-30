import { updateWord } from './lib/db.js';
import { bundledEnglish } from './lib/dictionary.js';
import { button, el, inLang, speakButton, usageList } from './lib/dom.js';
import { soundOf } from './lib/languages.js';
import { bundledOnline, lookup, marksOf, usageOf } from './lib/lookup.js';
import { SET, practiced, suggestWords } from './lib/practice.js';
import { choicesFor, clozeOf, shuffle } from './lib/quiz.js';
import { loadDaily, loadEnglish, loadSentences } from './lib/shards.js';

/** Let the user choose the words to practice. Resolves to their records, or null. */
export function chooseWords(dialog, lang, mode, records) {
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
  const chosen = () => [...list.querySelectorAll('input:checked')].map((input) => byWord.get(input.value));
  let result = null;
  const start = button('開始練習', () => {
    result = chosen();
    dialog.close();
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
  const title = el('h2', '', '選擇題練習');
  title.id = 'practice-title';
  dialog.replaceChildren(title, el('p', 'muted', '先列出最近忘記和今天要複習的字，你可以更換。答錯的字會排到明天複習。'), search, list, count,
    el('div', 'actions', start, button('取消', () => dialog.close())));
  dialog.showModal();
  start.focus();
  return new Promise((resolve) => { dialog.addEventListener('close', () => resolve(result), { once: true }); });
}

/** Words of the daily sentences, to fill up the choices of a small set. */
async function someWords(lang, count) {
  const rows = shuffle((await loadDaily())[lang]).slice(0, count);
  // The sentences have forms such as "subscribing" and 취소되었다. The choices are dictionary forms.
  const found = await Promise.all(rows.map((row) => lookup(row[3])));
  const words = [...new Set(found.filter(Boolean).map((e) => e.lemma || e.word))];
  return (await Promise.all(words.map((w) => lookup(w, true)))).filter((e) => e?.zh);
}

/** Example sentences: those fetched for the word, then the bundled ones, those with a translation first. */
async function examplesOf(record) {
  const fetched = (record.online?.examples ?? []).filter((x) => x.zh);
  const bundled = await bundledOnline(record);
  if (bundled) return [...fetched, ...bundled.examples];
  const translated = [];
  for (const word of new Set([record.word, record.lemma].filter(Boolean).map((w) => w.toLowerCase()))) {
    const file = /^[a-z]/.test(word) ? await loadSentences(word[0]) : {};
    if (Object.hasOwn(file, word)) translated.push(...file[word].map(([en, zh, id]) => ({ en, zh, source: `https://tatoeba.org/sentences/show/${id}` })));
  }
  const english = await bundledEnglish(record, loadEnglish);
  return [...shuffle([...fetched, ...translated]), ...(english?.meanings ?? []).flatMap((m) => m.definitions).filter((d) => d.example).map((d) => ({ en: d.example, zh: '', source: '' }))];
}

function mascot(mood) {
  const node = el('div', 'mascot');
  node.dataset.mood = mood;
  node.ariaHidden = 'true';
  return node;
}

function gap() {
  const node = el('span', 'gap');
  node.role = 'img';
  node.ariaLabel = '空格';
  return node;
}

/** Ask about `records` in `box`, one question at a time. Resolves when the user is done or leaves. */
export async function quiz(box, lang, records) {
  box.replaceChildren(el('p', 'empty', '準備題目…'));
  const [prepared, fillers] = await Promise.all([Promise.all(records.map(async (record) => {
    const marks = (s) => marksOf(record, s);
    // The sentence that the user met the word in comes first.
    const own = await clozeOf(record.contexts.filter((c) => c.sentence).map((c) => ({ en: c.sentence, zh: '', source: '' })), marks);
    return { record, own, cloze: own ?? await clozeOf(await examplesOf(record), marks) };
  })), someWords(lang, 30)]);
  const items = prepared.filter(({ record, cloze }) => record.zh || cloze);
  const skipped = prepared.filter((item) => !items.includes(item)).map(({ record }) => record.word);
  const note = () => skipped.length > 0 && el('p', 'skipped', `這次沒有考：${skipped.join('、')}。字典裡沒有中文，也沒有可用的句子。`);

  return new Promise((resolve) => {
    let queue;
    let wrong;
    let done;
    let pick = null; // answers the question that is shown

    const leave = () => {
      document.removeEventListener('keydown', onKey);
      box.replaceChildren();
      resolve();
    };
    function onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.key === 'Escape') return leave();
      if (/^[1-4]$/.test(event.key)) pick?.(Number(event.key) - 1);
    }

    async function next() {
      if (!queue.length) return finish();
      const { record, own, cloze } = queue[0];
      const usage = await usageOf(record);
      const choices = choicesFor(record, records.filter((r) => r !== record), fillers);
      const sentence = cloze && inLang(lang, el('p', 'cloze english', ...cloze.parts.map((p) => (p.hit ? gap() : p.text))));
      const translation = el('p', 'translation');
      const again = wrong.has(record.word);
      const says = el('p', 'bubble', again ? '再試一次這個字' : cloze ? '空格裡是哪個字？' : '哪個字是這個意思？');
      says.setAttribute('role', 'status');
      const companion = el('div', 'companion', mascot('ready'), says);
      const nodes = choices.map((word, i) => button('', () => pick?.(i)));
      nodes.forEach((node, i) => node.append(el('span', 'key', String(i + 1)), inLang(lang, el('span', '', choices[i]))));
      const learned = el('div');
      const actions = el('div', 'review-actions');
      const progress = Object.assign(document.createElement('progress'), { max: items.length, value: done, ariaLabel: '進度' });
      const count = el('span', 'muted', `${done} / ${items.length}`);

      pick = async (i) => {
        if (!nodes[i]) return;
        pick = null;
        const right = choices[i] === record.word;
        nodes.forEach((node, n) => {
          node.disabled = true;
          const mark = choices[n] === record.word ? ['right', '✓'] : n === i ? ['wrong', '✕'] : null;
          if (!mark) return;
          node.classList.add(mark[0]);
          node.firstChild.textContent = mark[1];
        });
        const item = queue.shift();
        if (right) done += 1;
        else {
          queue.push(item);
          wrong.add(record.word);
        }
        progress.value = done;
        count.textContent = `${done} / ${items.length}`;
        companion.firstChild.dataset.mood = right ? 'remembered' : 'forgotten';
        says.textContent = right ? '答對了！' : `答案是 ${record.word}，等一下再考一次`;
        sentence?.replaceChildren(...cloze.parts.map((p) => (p.hit ? el('mark', '', p.text) : p.text)));
        if (cloze?.zh) translation.textContent = cloze.zh;
        learned.className = 'learned';
        learned.append(inLang(lang, el('strong', 'english', record.word)), inLang(lang, el('span', 'muted phonetic', record.online?.english?.phonetic || soundOf(record))),
          speakButton(() => chrome.runtime.sendMessage({ type: 'play', url: record.online?.english?.audio ?? '', word: record.word })),
          cloze?.source ? Object.assign(el('a', 'source', '例句來源'), { href: cloze.source, target: '_blank', rel: 'noreferrer' }) : '', usageList(usage, lang) || '');
        const go = button(queue.length ? '下一題' : '看結果', next, 'primary');
        actions.replaceChildren(go);
        go.focus({ preventScroll: true });
        actions.scrollIntoView({ block: 'nearest' });
        // Only the first answer of a word counts. Another tab may have deleted the word in the meantime.
        if (!again) {
          await updateWord(record.word, (r) => r && practiced(r, right, Date.now()), record.lang).catch((error) => {
            console.error(error);
            says.textContent += '（沒有存到這次的回答）';
          });
        }
      };
      box.replaceChildren(el('div', 'quiz',
        el('div', 'review-top', progress, count, button('結束', leave)), companion,
        el('div', cloze?.parts.reduce((n, p) => n + p.text.length, 0) > 160 ? 'flashcard long' : 'flashcard',
          own && el('p', 'own', '你存下的句子'), sentence, sentence && translation, el('p', sentence ? 'hint' : 'hint alone', record.zh || '字典裡沒有這個字的中文')),
        el('div', 'answers', ...nodes), learned, actions, el('p', 'muted keys', sentence ? '選項是單字的原形　1–4：作答　Esc：結束' : '1–4：作答　Esc：結束'), note()));
      scrollTo(0, 0);
    }

    function finish() {
      const back = button('回字庫', leave, 'primary');
      if (!items.length) {
        box.replaceChildren(el('div', 'quiz', note(), el('div', 'review-actions', back)));
        return back.focus();
      }
      const rows = [...items].sort((a, b) => wrong.has(b.record.word) - wrong.has(a.record.word)).map(({ record }) => {
        const ok = !wrong.has(record.word);
        const sign = Object.assign(el('span', 'key', ok ? '✓' : '✕'), { role: 'img', ariaLabel: ok ? '一次答對' : '答錯過' });
        return el('li', ok ? 'ok' : 'no', sign, inLang(lang, el('strong', '', record.word)), el('span', 'gloss', record.zh.split('\n')[0]));
      });
      box.replaceChildren(el('div', 'quiz',
        el('div', 'flashcard', mascot('done'), el('h2', 'score', String(items.length - wrong.size), el('span', '', ` / ${items.length} 一次答對`)),
          el('p', '', wrong.size ? `答錯的 ${wrong.size} 個字，明天會再複習。` : '全部一次答對，太厲害了！')),
        el('ul', 'results', ...rows), note(), el('div', 'review-actions', button('再練習一次', begin), back)));
      back.focus({ preventScroll: true });
      scrollTo(0, 0);
    }

    function begin() {
      queue = shuffle(items);
      wrong = new Set();
      done = 0;
      return next();
    }
    document.addEventListener('keydown', onKey);
    begin();
  });
}
