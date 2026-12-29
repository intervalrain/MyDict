import { button, el, inLang } from './lib/dom.js';
import { examsOf } from './lib/exams.js';
import { dayOf } from './lib/schedule.js';
import { forecast, hardest, perDay, stages, streak, totals } from './lib/stats.js';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const dateOf = (day) => new Date(`${day}T00:00`);
const short = (day) => `${dateOf(day).getMonth() + 1}/${dateOf(day).getDate()}`;
const full = (day) => `${short(day)}（${WEEKDAYS[dateOf(day).getDay()]}）`;

const tip = el('div', 'tip');
tip.setAttribute('popover', 'manual');
tip.ariaHidden = 'true';

/** Show `value` and `label` next to a mark, for the mouse and for the keyboard. */
function withTip(node, value, label) {
  node.role = 'img';
  node.ariaLabel = `${label}：${value}`;
  const show = () => {
    tip.replaceChildren(el('strong', '', value), el('span', '', label));
    if (!tip.isConnected) document.body.append(tip);
    tip.showPopover();
    const box = node.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, box.left + box.width / 2 - width / 2))}px`;
    tip.style.top = `${box.top - height - 8 < 0 ? box.bottom + 8 : box.top - height - 8}px`;
  };
  const hide = () => { if (tip.isConnected) tip.hidePopover(); };
  node.addEventListener('pointerenter', show);
  node.addEventListener('pointerleave', hide);
  node.addEventListener('focus', show);
  node.addEventListener('blur', hide);
  return node;
}

/** One stop for the Tab key per chart. The arrow keys go from mark to mark. */
function withArrows(chart, marks, start = marks.length - 1, step = 1) {
  marks.forEach((mark, i) => { mark.tabIndex = i === start ? 0 : -1; });
  chart.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: -step, ArrowRight: step, ArrowUp: -1, ArrowDown: 1 }[event.key];
    const to = marks[marks.indexOf(event.target) + move];
    if (!to) return;
    event.preventDefault();
    event.target.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });
  return chart;
}

const tile = (label, value, unit = '', detail = '') =>
  el('div', 'tile', el('p', 'muted', label), el('p', 'value', String(value), unit && el('span', '', ` ${unit}`)), detail && el('p', 'muted detail', detail));

/** Columns for days. `labels` has the indexes of the days whose date stands below. */
function columns(rows, { value, tell, name, labels, numbers = false }) {
  const most = Math.max(1, ...rows.map(value));
  const marks = rows.map((row, i) => {
    const bar = el('span', 'fill');
    bar.style.height = `${(value(row) / most) * 100}%`;
    const column = el('span', 'column', numbers && value(row) > 0 && el('span', 'number', String(value(row))), bar);
    const text = name?.(row, i) ?? full(row.day);
    const mark = withTip(el('span', 'day', column, el('span', 'date', labels.includes(i) ? name?.(row, i) ?? short(row.day) : '')), tell(row), text);
    return mark;
  });
  const plot = el('div', 'columns', ...marks);
  plot.dataset.dense = rows.length > 31;
  return el('div', 'plot', !numbers && el('span', 'top muted', String(most)), withArrows(plot, marks, numbers ? 0 : undefined));
}

/** The numbers of a chart, for whoever prefers to read them. */
function table(heads, rows) {
  return el('details', 'numbers', el('summary', '', '看數字'), el('div', 'scroll', el('table', '',
    el('thead', '', el('tr', '', ...heads.map((h) => el('th', '', h)))),
    el('tbody', '', ...rows.map((row) => el('tr', '', ...row.map((cell) => el('td', '', String(cell)))))))));
}

const panel = (title, about, ...content) => el('section', 'panel', el('h3', '', title), about && el('p', 'muted', about), ...content);

const WEEKS = 16;

/** The last weeks, one square for each day. */
function calendar(records, now) {
  const today = dateOf(dayOf(now)).getDay();
  const rows = perDay(records, (WEEKS - 1) * 7 + today + 1, now);
  const most = Math.max(4, ...rows.map((r) => r.answers));
  const levelOf = (n) => (n ? Math.min(4, Math.ceil((n / most) * 4)) : 0);
  const marks = rows.map((row) => {
    const cell = el('span', 'cell');
    cell.dataset.level = levelOf(row.answers);
    return withTip(cell, row.answers ? `${row.answers} 次` : '沒有複習', full(row.day));
  });
  const months = Array.from({ length: WEEKS }, (_, w) => {
    const month = dateOf(rows[w * 7].day).getMonth();
    return el('span', '', w === 0 || month !== dateOf(rows[(w - 1) * 7].day).getMonth() ? `${month + 1}月` : '');
  });
  // The label of a month that is only starting would touch the next one.
  if (months[1].textContent) months[0].textContent = '';
  const legend = el('p', 'legend muted', '少', ...[0, 1, 2, 3, 4].map((level) => {
    const cell = el('span', 'cell');
    cell.dataset.level = level;
    return cell;
  }), '多');
  return el('div', '', el('div', 'months muted', ...months), withArrows(el('div', 'calendar', ...marks), marks, undefined, 7), legend);
}

function hardList(list, lang, practice) {
  if (!list.length) return el('p', 'muted', '這段時間沒有忘記的字。');
  return el('div', '', el('ul', 'hard', ...list.map(({ record, times }) =>
    el('li', '', inLang(lang, el('strong', '', record.word)), el('span', 'gloss', record.zh.split('\n')[0]), el('span', 'muted', `忘了 ${times} 次`)))),
  button('練習這些字', () => practice(list.map(({ record }) => record))));
}

/** The numbers below the cards of today. */
export function renderOverview(box, { records, lang, plan, practice }) {
  const now = Date.now();
  box.hidden = !records.length;
  if (!records.length) return;
  const month = totals(perDay(records, 30, now));
  const known = records.filter((r) => r.status === 'known').length;
  const days = streak(records, now);
  const coming = forecast(records, 7, now);
  const names = ['今天', '明天'];
  box.replaceChildren(
    el('div', 'tiles',
      tile('連續複習', days, '天', days ? '' : '今天複習一張就開始'),
      tile('今天的卡片', plan.done, `/ ${plan.done + plan.queue.length}`),
      tile('記得率', month.recall ?? '–', month.recall === null ? '' : '%', '最近 30 天'),
      tile('已學會', known, `/ ${records.length} 個字`)),
    el('div', 'panels',
      panel('複習紀錄', `最近 ${WEEKS} 週`, calendar(records, now)),
      panel('未來一週要複習的字', '', columns(coming, {
        value: (r) => r.words, tell: (r) => `${r.words} 個字`, labels: [0, 1, 2, 3, 4, 5, 6], numbers: true,
        name: (r, i) => names[i] ?? `週${WEEKDAYS[dateOf(r.day).getDay()]}`,
      }))),
    panel('最常忘記的字', '最近 30 天', hardList(hardest(records, 5, 30, now), lang, practice)));
}

const RANGES = [7, 30, 90];
let range = 30;

export function renderStats(box, { records, lang, practice }) {
  const now = Date.now();
  const draw = () => renderStats(box, { records, lang, practice });
  if (!records.length) return box.replaceChildren(el('p', 'empty', '存下單字並開始複習後，這裡會有你的學習統計。'));
  const rows = perDay(records, range, now);
  const sum = totals(rows);
  const last = rows.length - 1;
  const labels = range === 7 ? rows.map((_, i) => i) : [0, 1, 2, 3, 4].map((i) => Math.round((last * i) / 4));
  const choice = el('div', 'ranges', ...RANGES.map((days) => {
    const node = button(`${days} 天`, () => {
      range = days;
      draw();
      box.querySelector('.ranges [aria-pressed=true]').focus();
    });
    node.setAttribute('aria-pressed', days === range);
    return node;
  }));
  choice.role = 'group';
  choice.ariaLabel = '統計期間';
  const steps = stages(records);
  const most = Math.max(1, ...steps.map((s) => s.words));
  const bars = (list) => el('ul', 'bars', ...list.map(({ label, value, share, detail }) => {
    const bar = el('span', 'fill');
    bar.style.width = `${share * 100}%`;
    return el('li', '', el('span', '', label), el('span', 'track', bar), el('span', 'number', String(value), detail && el('span', 'muted', detail)));
  }));
  const exams = examsOf(lang).map((exam) => {
    const own = records.filter((r) => r.exams.includes(exam.code));
    const known = own.filter((r) => r.status === 'known').length;
    return { label: exam.label, value: known, share: own.length ? known / own.length : 0, detail: ` / ${own.length}` };
  });
  box.replaceChildren(choice,
    el('div', 'tiles',
      tile('複習', sum.answers, '次'), tile('記得率', sum.recall ?? '–', sum.recall === null ? '' : '%'),
      tile('有複習的日子', sum.days, `/ ${range} 天`), tile('新存的字', sum.saved, '個')),
    panel('每天複習', '卡片和選擇題的次數', columns(rows, {
      value: (r) => r.answers, labels, tell: (r) => (r.answers ? `${r.answers} 次，記得 ${Math.round((r.remembered / r.answers) * 100)}%` : '沒有複習'),
    })),
    panel('每天新存的字', '', columns(rows, { value: (r) => r.saved, labels, tell: (r) => `${r.saved} 個字` })),
    table(['日期', '複習', '記得', '新存'], [...rows].reverse().map((r) => [full(r.day), r.answers, r.remembered, r.saved])),
    panel('最常忘記的字', `最近 ${range} 天`, hardList(hardest(records, 10, range, now), lang, practice)),
    el('div', 'panels',
      panel('記憶階段', '目前每個字隔多久複習一次', bars(steps.map((s) => ({ label: s.label, value: s.words, share: s.words / most })))),
      panel(lang === 'en' ? '考試單字' : '各程度的單字', '已學會的字，占存下的字多少', bars(exams))),
    el('p', 'muted', '刪除單字時，它的複習紀錄也會一起刪除，不再列入統計。'));
}
