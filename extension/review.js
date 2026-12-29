import { wordsOf } from './lib/styles.js';
import { updateWord } from './lib/db.js';
import { lookupLocal } from './lib/dictionary.js';
import { button, el, speakButton, usageList } from './lib/dom.js';
import { highlight } from './lib/highlight.js';
import { answer } from './lib/schedule.js';
import { loadShard, loadUsage } from './lib/shards.js';
import { wordUsage } from './lib/usage.js';

function mascot(mood) {
  const node = el('div', 'mascot');
  node.dataset.mood = mood;
  node.ariaHidden = 'true';
  return node;
}

/** Review `records` in `box`, one card at a time. Resolves when the user is done or leaves. */
export function review(box, records) {
  const queue = [...records];
  const forgotten = new Set();
  let done = 0;
  let mood = 'ready';
  let usage = []; // of the word that is shown
  let turned = false;
  let busy = false;
  let left = false;

  return new Promise((resolve) => {
    const leave = () => {
      left = true;
      document.removeEventListener('keydown', onKey);
      box.replaceChildren();
      resolve();
    };
    const play = () => {
      const [record] = queue;
      chrome.runtime.sendMessage({ type: 'play', url: record.online?.english?.audio ?? '', word: record.word });
    };

    async function reply(remembered) {
      if (busy) return;
      busy = true;
      const record = queue.shift();
      try {
        // Another tab may have deleted the word in the meantime.
        await updateWord(record.word, (r) => r && answer(r, remembered, Date.now()));
      } catch (error) {
        console.error(error);
        queue.unshift(record);
        busy = false;
        box.querySelector('[role=alert]').textContent = '沒有存到這次的回答，請再按一次。';
        return;
      }
      mood = remembered ? 'remembered' : 'forgotten';
      if (remembered) done += 1;
      else {
        forgotten.add(record.word);
        queue.push(record);
      }
      busy = false;
      await show();
    }

    async function show() {
      if (left) return;
      turned = false;
      if (!queue.length) return finish();
      const [record] = queue;
      const sentence = record.contexts[0]?.sentence ?? '';
      const parts = await highlight(sentence, record.word, (w) => lookupLocal(w, loadShard));
      usage = await wordUsage(record, loadUsage);
      if (left) return;
      const turn = button('看答案', flip, 'primary');
      box.replaceChildren(
        el('div', 'review-top',
          Object.assign(document.createElement('progress'), { max: records.length, value: done, ariaLabel: '進度' }),
          el('span', 'muted', `${done} / ${records.length}`, forgotten.has(record.word) && '　再考一次'),
          button('結束', leave)),
        el('div', 'review-mascot', mascot(mood), el('p', 'muted', wordsOf(document.documentElement.dataset.style)[mood])),
        el('div', 'flashcard',
          el('h2', 'review-word', record.word),
          sentence && el('p', 'review-sentence english', ...parts.map((p) => (p.hit ? el('mark', '', p.text) : p.text)))),
        el('div', 'review-actions', turn),
        el('p', 'muted keys', '空白鍵：看答案　Esc：結束'));
      turn.focus();
    }

    function flip() {
      if (turned) return;
      turned = true;
      const [record] = queue;
      const { english, examples = [] } = record.online ?? {};
      const phonetic = english?.phonetic || (record.phonetic && `/${record.phonetic}/`);
      const example = examples[0];
      const back = el('div', 'review-back',
        el('p', 'muted', el('span', 'phonetic', phonetic), ' ', speakButton(play)),
        el('p', 'zh', record.zh || english?.meanings[0]?.definitions[0]?.text || '內建字典沒有這個字的中文。'),
        usageList(usage),
        example && el('p', '', el('span', 'english', example.en), example.zh && el('br'), example.zh && el('span', 'muted', example.zh)));
      back.tabIndex = -1;
      box.querySelector('.flashcard').append(back);
      box.querySelector('.flashcard').classList.add('turned');
      box.querySelector('.review-actions').replaceChildren(
        button('忘了', () => reply(false)), button('記得', () => reply(true), 'primary'));
      const alert = el('p', '');
      alert.setAttribute('role', 'alert');
      box.querySelector('.keys').replaceWith(el('p', 'muted keys', '1：忘了　2：記得　P：發音　Esc：結束'), alert);
      back.focus();
    }

    function finish() {
      const back = button('回字庫', leave, 'primary');
      box.replaceChildren(el('div', 'flashcard', mascot('done'),
        el('h2', '', '今天複習完了！'),
        el('p', '', `複習了 ${records.length} 個字`, forgotten.size > 0 && `，忘了的 ${forgotten.size} 個明天會再出現`, '。')),
      el('div', 'review-actions', back));
      back.focus();
    }

    function onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.key === 'Escape') return leave();
      if (!queue.length) return;
      if (event.key === ' ' && !turned && event.target.tagName !== 'BUTTON') { event.preventDefault(); flip(); }
      if (!turned) return;
      if (event.key === '1') reply(false);
      if (event.key === '2') reply(true);
      if (event.key.toLowerCase() === 'p') play();
    }

    document.addEventListener('keydown', onKey);
    show();
  });
}
