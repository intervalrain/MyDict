/** The numbers of the overview and the statistics. Answers belong to their word, so those of deleted words are gone. */
import { INTERVALS, dayOf, daysUntil } from './schedule.js';

const answersOf = (records) => records.flatMap((r) => r.review?.answers ?? []);

/** One row for each of the last `days` days, the oldest first. */
export function perDay(records, days, now) {
  const rows = Array.from({ length: days }, (_, i) => ({ day: dayOf(now, i + 1 - days), answers: 0, remembered: 0, saved: 0 }));
  const byDay = new Map(rows.map((row) => [row.day, row]));
  for (const { at, remembered } of answersOf(records)) {
    const row = byDay.get(dayOf(at));
    if (!row) continue;
    row.answers += 1;
    if (remembered) row.remembered += 1;
  }
  for (const { savedAt } of records) {
    const row = byDay.get(dayOf(savedAt));
    if (row) row.saved += 1;
  }
  return rows;
}

export function totals(rows) {
  const sum = (key) => rows.reduce((n, row) => n + row[key], 0);
  const answers = sum('answers');
  return { answers, saved: sum('saved'), days: rows.filter((row) => row.answers).length, recall: answers ? Math.round((sum('remembered') / answers) * 100) : null };
}

/** Days in a row with an answer. Today does not break it before it is over. */
export function streak(records, now) {
  const days = new Set(answersOf(records).map((a) => dayOf(a.at)));
  let count = 0;
  for (let back = days.has(dayOf(now)) ? 0 : 1; days.has(dayOf(now, -back)); back += 1) count += 1;
  return count;
}

/** How many words come back on each of the next `days` days, today first. */
export function forecast(records, days, now) {
  const rows = Array.from({ length: days }, (_, i) => ({ day: dayOf(now, i), words: 0 }));
  for (const record of records) {
    const row = rows[daysUntil(record, now)];
    if (row) row.words += 1;
  }
  return rows;
}

/** How far the words are: new, waiting for one of the intervals, or learned. */
export function stages(records) {
  const learning = records.filter((r) => r.status === 'learning');
  const at = (step) => learning.filter((r) => (r.review?.step ?? 0) === step).length;
  return [{ label: '還沒複習', words: at(0) }, ...INTERVALS.map((days, i) => ({ label: `隔 ${days} 天`, words: at(i + 1) })),
    { label: '已學會', words: records.filter((r) => r.status === 'known').length }];
}

/** The words forgotten most often in the last `days` days. */
export function hardest(records, count, days, now) {
  const first = dayOf(now, 1 - days);
  return records.map((record) => ({ record, times: (record.review?.answers ?? []).filter((a) => !a.remembered && dayOf(a.at) >= first).length }))
    .filter(({ times }) => times).sort((a, b) => b.times - a.times || a.record.word.localeCompare(b.record.word)).slice(0, count);
}
