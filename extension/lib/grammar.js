import { answer, dayOf, isDue } from './schedule.js';

/** Grammar topics. To add one, add `data/grammar/<id>.json` with a lesson and questions, and a line here. */
export const TOPICS = [
  { id: 'pos', label: '詞性' },
  { id: 'tense', label: '時態' },
  { id: 'agreement', label: '主詞動詞一致' },
  { id: 'passive', label: '主動與被動' },
  { id: 'verbal', label: '-ing 與 to' },
  { id: 'participle', label: '分詞' },
  { id: 'relative', label: '關係子句' },
];

export const ROUND = 10; // questions in one round
const RECENT = 10; // answers that count for the score of a topic
const WEAK = 3; // wrong ones among them that mark a topic as weak

/**
 * The record of a question after an answer. A question that was right at once is done. A wrong one
 * returns tomorrow, and then on the schedule of the flashcards.
 */
export function answerQuestion(old, right, now) {
  if (old && right) return answer(old, true, now);
  const answers = [...(old?.review.answers ?? []), { at: now, remembered: right }];
  return right
    ? { status: 'known', review: { step: 0, due: '', answers } }
    : { status: 'learning', review: { step: 1, due: dayOf(now, 1), answers } };
}

const lastAt = (record) => record.review.answers.at(-1).at;

/** The next round: questions that are due, then new ones. When there are none, those answered the longest ago. */
export function nextRound(questions, progress, now) {
  const due = questions.filter(({ id }) => progress[id] && isDue(progress[id], now))
    .sort((a, b) => progress[a.id].review.due.localeCompare(progress[b.id].review.due));
  const round = [...due, ...questions.filter(({ id }) => !progress[id])];
  const again = () => questions.toSorted((a, b) => lastAt(progress[a.id]) - lastAt(progress[b.id]));
  return (round.length ? round : again()).slice(0, ROUND);
}

/** How the user does in a topic: questions `seen` and `due`, the share of right answers lately, and whether it is `weak`. */
export function topicState(questions, progress, now) {
  const records = questions.map(({ id }) => progress[id]).filter(Boolean);
  const recent = records.flatMap((r) => r.review.answers).sort((a, b) => a.at - b.at).slice(-RECENT);
  const wrong = recent.filter((a) => !a.remembered).length;
  return {
    total: questions.length,
    seen: records.length,
    due: records.filter((r) => isDue(r, now)).length,
    score: recent.length ? Math.round(100 * (1 - wrong / recent.length)) : null,
    weak: wrong >= WEAK,
  };
}

/** The choices of a question in a random order, so that a place cannot be learned by heart. */
export function shuffled(list, random = Math.random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** "a *reliable* supplier" as parts, where the ones between stars are a `hit`. */
export const marked = (text) => text.split('*').map((part, i) => ({ text: part, hit: i % 2 === 1 })).filter((p) => p.text);
