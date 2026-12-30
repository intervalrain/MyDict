/** Practice with multiple-choice questions: which words to ask, and what an answer changes. */
import { dayOf, dueWords, restart } from './schedule.js';

export const SET = { min: 10, max: 20 };

const RECENT = 7 * 864e5;
const lastForgotten = (r) => r.review?.answers.findLast((a) => !a.remembered)?.at ?? 0;

/** Words to practice: those forgotten in the last week, then those due today, then new ones until there are enough. */
export function suggestWords(records, mode, now) {
  const learning = records.filter((r) => r.status === 'learning');
  const other = (r) => (mode && !r.exams.includes(mode) ? 1 : 0);
  const forgotten = learning.filter((r) => lastForgotten(r) > now - RECENT)
    .sort((a, b) => other(a) - other(b) || lastForgotten(b) - lastForgotten(a));
  const needed = [...new Set([...forgotten, ...dueWords(learning, mode, now)])];
  const rest = learning.filter((r) => !needed.includes(r)).sort((a, b) => other(a) - other(b) || b.savedAt - a.savedAt);
  return [...needed, ...rest.slice(0, Math.max(0, SET.min - needed.length))].slice(0, SET.max).map((r) => r.word);
}

/**
 * The record after a question. A mistake makes the word due tomorrow. A right answer only adds to the history, because
 * choosing a word is easier than remembering it. `quiz` tells these answers from those of the flashcards.
 */
export function practiced(record, remembered, now) {
  const { review, ...rest } = record.review && (remembered || record.status === 'learning') ? record : { ...restart(record, now), status: remembered ? record.status : 'learning' };
  const answers = [...review.answers, { at: now, remembered, quiz: true }];
  return { ...rest, review: remembered ? { ...review, answers } : { step: 1, due: dayOf(now, 1), answers } };
}
