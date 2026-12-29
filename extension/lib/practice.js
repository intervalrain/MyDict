/** Practice on the website: which words go there, and what comes back. */
import { dayOf, dueWords, restart } from './schedule.js';

/** The only website that may talk to the extension. The manifest has it too. */
export const SITE = 'https://vocabmon-tw.vercel.app';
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

/** Everything that the website gets. */
export function makeSet(lang, mode, look, records, now) {
  const chosen = records.slice(0, SET.max);
  // The latest sentences that a word was saved with, without the pages they are from.
  const sentencesOf = (r) => r.contexts.map((c) => c.sentence).filter(Boolean).slice(0, 3);
  return { id: now, lang, mode: mode ?? '', look, words: chosen.map((r) => r.word), sentences: Object.fromEntries(chosen.map((r) => [r.word, sentencesOf(r)])) };
}

/** The record after a mistake on the website: due tomorrow. A set counts a word once; `id` is the time it was made. */
export function missed(record, id, now) {
  if (record.review?.answers.some((a) => !a.remembered && a.at >= id)) return undefined;
  const { review, ...rest } = record.status === 'learning' && record.review ? record : restart(record, now);
  return { ...rest, review: { step: 1, due: dayOf(now, 1), answers: [...review.answers, { at: now, remembered: false }] } };
}
