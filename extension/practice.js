import { getSetting, putSetting } from './lib/db.js';
import { button, el } from './lib/dom.js';
import { answerQuestion, marked, shuffled } from './lib/grammar.js';

// The invisible word joiner keeps the hyphen of an ending such as "-al" on the same line.
const parts = (text) => marked(text.replace(/-(?=[a-z])/g, '-\u2060')).map((p) => (p.hit ? el('mark', '', p.text) : p.text));

function mascot() {
  const node = el('div', 'mascot');
  node.dataset.mood = 'done';
  node.ariaHidden = 'true';
  return node;
}

/** Show the lesson of a topic in `box`. Resolves to true when the user wants to practice. */
export function lesson(box, label, sections) {
  return new Promise((resolve) => {
    const leave = (go) => {
      document.removeEventListener('keydown', onKey);
      box.replaceChildren();
      resolve(go);
    };
    const onKey = (event) => { if (event.key === 'Escape') leave(false); };
    const title = el('h2', '', `${label}：重點講解`);
    title.tabIndex = -1;
    box.replaceChildren(
      el('div', 'review-top', title, button('結束', () => leave(false))),
      el('div', 'lesson', ...sections.map((s) => el('section', '', el('h3', '', s.title), s.text && el('p', '', s.text),
        s.items.length > 0 && el('ul', '', ...s.items.map((x) => el('li', '', el('span', '', x.label), el('span', 'english', ...parts(x.text)))))))),
      el('div', 'review-actions', button('開始練習', () => leave(true), 'primary')));
    document.addEventListener('keydown', onKey);
    title.focus();
    scrollTo(0, 0);
  });
}

/** Ask `questions` in `box`, one at a time. Resolves when the user is done or leaves. */
export function practice(box, questions) {
  let at = 0;
  let right = 0;
  let choices;
  let state = 'asking'; // then 'saving' and 'answered', and at the end 'finished'

  return new Promise((resolve) => {
    const leave = () => {
      document.removeEventListener('keydown', onKey);
      box.replaceChildren();
      resolve();
    };

    function show() {
      state = 'asking';
      const question = questions[at];
      const [before, after] = question.text.split('___');
      choices = shuffled([question.answer, ...question.others]);
      const sentence = el('h2', 'question english', before, el('span', 'blank', '＿＿＿'), after);
      sentence.tabIndex = -1;
      const result = el('div', 'explanation');
      result.setAttribute('role', 'status');
      const alert = el('p', '');
      alert.setAttribute('role', 'alert');
      box.replaceChildren(
        el('div', 'review-top',
          Object.assign(document.createElement('progress'), { max: questions.length, value: at, ariaLabel: '進度' }),
          el('span', 'muted', `${at + 1} / ${questions.length}`),
          button('結束', leave)),
        el('div', 'flashcard quiz', sentence,
          el('div', 'choices', ...choices.map((choice, i) => {
            const node = button('', () => choose(choice));
            node.append(el('span', 'muted', `${i + 1}`), el('span', 'english', choice), el('span', 'verdict'));
            return node;
          })),
          result),
        alert,
        el('div', 'review-actions'),
        el('p', 'muted keys', '1–4：選答案　Esc：結束'));
      sentence.focus();
      scrollTo(0, 0);
    }

    async function choose(choice) {
      if (state !== 'asking') return;
      state = 'saving';
      const question = questions[at];
      const correct = choice === question.answer;
      try {
        // Read again, because another tab may have saved answers in the meantime.
        const progress = (await getSetting('grammar')) ?? {};
        await putSetting('grammar', { ...progress, [question.id]: answerQuestion(progress[question.id], correct, Date.now()) });
      } catch (error) {
        console.error(error);
        state = 'asking';
        box.querySelector('[role=alert]').textContent = '沒有存到這次的回答，請再按一次。';
        return;
      }
      if (!box.firstChild) return; // the user has left
      state = 'answered';
      right += correct;
      box.querySelector('[role=alert]').textContent = '';
      box.querySelector('.blank').replaceChildren(question.answer);
      box.querySelector('.blank').classList.add('filled');
      box.querySelectorAll('.choices button').forEach((node, i) => {
        node.disabled = true;
        if (choices[i] === question.answer) {
          node.classList.add('right');
          node.querySelector('.verdict').append('✓', el('span', '', ' 正確答案'));
        } else if (choices[i] === choice) {
          node.classList.add('wrong');
          node.querySelector('.verdict').append('✗', el('span', '', ' 你的答案'));
        }
      });
      box.querySelector('.explanation').append(
        el('p', '', el('strong', '', correct ? '答對了！' : `答案是 ${question.answer}。`), question.why),
        el('p', 'muted', question.zh, !correct && el('br'), !correct && '這一題明天會再出現。'));
      const next = button(at + 1 < questions.length ? '下一題' : '看結果', advance, 'primary');
      box.querySelector('.review-actions').append(next);
      box.querySelector('.keys').textContent = 'Enter：繼續　Esc：結束';
      next.focus();
    }

    function advance() {
      at += 1;
      if (at < questions.length) return show();
      state = 'finished';
      const wrong = questions.length - right;
      const back = button('回字庫', leave, 'primary');
      box.replaceChildren(el('div', 'flashcard', mascot(), el('h2', '', '這一回合完成了！'),
        el('p', '', `${questions.length} 題答對 ${right} 題`, wrong > 0 && `，答錯的 ${wrong} 題明天會再出現`, '。')),
      el('div', 'review-actions', back));
      back.focus();
    }

    function onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.key === 'Escape') return leave();
      if (state === 'asking' && /^[1-4]$/.test(event.key)) choose(choices[event.key - 1]);
    }

    document.addEventListener('keydown', onKey);
    show();
  });
}
