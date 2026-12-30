// Days until a word returns, after it was remembered once, twice, and so on.
export const INTERVALS = [1, 3, 7, 14, 30];

/** The local date as "2026-12-29", so that a day starts at midnight and dates compare as text. */
export function dayOf(time, plus = 0) {
  const d = new Date(time);
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// `step` counts how often the word was remembered in a row. Words from before v0.2 have no
// review yet: an empty date is before every other, so they are due right away.
const reviewOf = (record) => record.review ?? { step: 0, due: '', answers: [] };

export const isDue = (record, now) => record.status === 'learning' && reviewOf(record).due <= dayOf(now);

/** Days until the word is reviewed: 0 when it is due, Infinity when it is learned. */
export function daysUntil(record, now) {
  if (record.status !== 'learning') return Infinity;
  if (isDue(record, now)) return 0;
  // Rounding evens out the hour that daylight saving time adds or removes.
  return Math.round((new Date(`${reviewOf(record).due}T00:00`) - new Date(`${dayOf(now)}T00:00`)) / 864e5);
}

/** Learn a word from the start: first asked tomorrow. */
export const restart = (record, now) =>
  ({ ...record, status: 'learning', review: { ...reviewOf(record), step: 0, due: dayOf(now, 1) } });

/** The record after the user saves a word. `old` is the saved record, if there is one. */
export function saveWord(old, entry, seen, now) {
  if (!old) return restart({ ...entry, contexts: [seen], savedAt: now, online: null }, now);
  const contexts = old.contexts.some((c) => c.sentence === seen.sentence) ? old.contexts : [seen, ...old.contexts];
  const record = { ...old, contexts };
  // Looking up a learned word again means that it was forgotten.
  return old.status === 'known' ? restart(record, now) : record;
}

/** The record after an answer. Repeating a word that is no longer due today only adds to its history. */
export function answer(record, remembered, now) {
  const review = reviewOf(record);
  const answers = [...review.answers, { at: now, remembered }];
  if (!isDue(record, now)) return { ...record, review: { ...review, answers } };
  if (!remembered) return { ...record, review: { step: 1, due: dayOf(now, INTERVALS[0]), answers } };
  if (review.step >= INTERVALS.length) return { ...record, status: 'known', review: { ...review, answers } };
  return { ...record, review: { step: review.step + 1, due: dayOf(now, INTERVALS[review.step]), answers } };
}

/** The words to review: those of the exam mode first, then those due the longest, then those saved first. */
export function dueWords(records, mode, now) {
  const other = (r) => (mode && !r.exams.includes(mode) ? 1 : 0);
  return records.filter((r) => isDue(r, now)).sort((a, b) =>
    other(a) - other(b) || reviewOf(a).due.localeCompare(reviewOf(b).due) || a.savedAt - b.savedAt);
}

export const LIMIT = { min: 5, max: 200, standard: 30 };
export const limitOf = (stored) => (Number.isInteger(stored) ? Math.min(LIMIT.max, Math.max(LIMIT.min, stored)) : LIMIT.standard);

/**
 * What to review today. At most `limit` different words a day, plus the `extra` ones that the user
 * asked for on that day. Returns the `queue`, how many words are `postponed`, and how many are `done`.
 */
export function planToday(records, { mode, limit, extra }, now) {
  const today = dayOf(now);
  // Answers are in the order of time. A word counts once, however often it was asked.
  // Questions with choices are extra practice, so they take nothing from the cards of the day.
  const done = records.filter((r) => dayOf(r.review?.answers.findLast((a) => !a.quiz)?.at ?? 0) === today).length;
  const due = dueWords(records, mode, now);
  const allowed = limitOf(limit) + (extra?.day === today ? extra.count : 0);
  const queue = due.slice(0, Math.max(0, allowed - done));
  return { queue, postponed: due.length - queue.length, done };
}

/** The setting that allows `count` more words today, whatever was allowed before. */
export const allowMore = (count, done, limit, now) => ({ day: dayOf(now), count: Math.max(0, done + count - limitOf(limit)) });
